import Phaser from 'phaser';
import { enhanceNpcDialogue, requestAdaptiveHint } from '@/ai/oracle';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createPlayer } from '@/content/player';
import { sfx } from '@/core/audio';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import type { BreakableBlock } from '@/entities/BreakableBlock';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { Fragment } from '@/entities/Fragment';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import type { Packet } from '@/entities/Packet';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { prefersReducedMotion } from '@/ui/presentation';
import { TuningPanel } from '@/ui/TuningPanel';
import { clampPlatformCarry } from '@/utils/math';
import { computeRank, defaultParSeconds } from '@/utils/rank';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  fragments: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  projectiles: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  breakables: Phaser.Physics.Arcade.StaticGroup;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns BIT, and resolves every
 * interaction (collect, dash-shatter, checkpoint, stomp/slice, projectile
 * deflect, bounce, finish).
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private hitstopUntil = 0;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    const isSameLevel = gameState.currentLevelId === def.id;
    if (!isSameLevel) {
      gameState.startLevel(def.id);
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.hitstopUntil = 0;
    this.platformPrev.clear();
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * (def.tileSize ?? GAME.TILE_SIZE));
    sfx.playMusic(theme.music ?? 'boot');

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      fragments: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      projectiles: this.physics.add.group({ allowGravity: false }),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      breakables: this.physics.add.staticGroup(),
      checkpoints: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    const cp = gameState.checkpoint;
    const useCp = cp !== null && cp.levelId === def.id;
    const spawn = useCp
      ? { x: cp.x, y: cp.y }
      : this.level.tileToWorld(def.playerStart.x, def.playerStart.y);

    if (useCp) {
      this.activateNearestCheckpoint(cp.x, cp.y);
    }

    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id, hint: useCp ? undefined : def.hint });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: useCp ? undefined : def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.setupOracleAi();
    this.bindKeys();

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    // Brief hitstop freeze on heavy impacts (shatter / stomp / dash-kill).
    if (time < this.hitstopUntil) return;
    if (this.physics.world.isPaused) {
      this.physics.world.resume();
    }

    gameState.levelTimeMs += Math.min(delta, 50);

    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    if (!prefersReducedMotion()) cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(
      this.player,
      this.level.oneways,
      undefined,
      () => {
        if (this.player.isDroppingThrough(this.time.now)) return false;
        if (this.player.body.velocity.y >= -10 && this.player.wantsDropThrough()) {
          this.player.beginDropThrough(this.time.now);
          return false;
        }
        return true;
      },
    );
    this.physics.add.collider(
      this.player,
      this.groups.breakables,
      undefined,
      (_p, object) => {
        if (!this.player.isDashing) return true;
        this.handleBreakable(object as BreakableBlock);
        return false;
      },
    );
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.breakables);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.collider(this.groups.projectiles, this.level.solids, (proj) => {
      (proj as Packet).pop(0xff8a3d);
    });
    this.physics.add.collider(this.groups.projectiles, this.groups.breakables, (proj) => {
      (proj as Packet).pop(0xff3d81);
    });

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.fragments, (_p, object) => {
      this.handleFragment(object as Fragment);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.projectiles, (_p, object) => {
      this.handleProjectile(object as Packet);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    const pause = (event: KeyboardEvent) => {
      if (!event.repeat) this.pauseGame();
    };
    this.input.keyboard?.on('keydown-ESC', pause);
    this.input.keyboard?.on('keydown-P', pause);
    this.input.keyboard?.on('keydown-R', (event: KeyboardEvent) => {
      if (event.repeat || this.finished || this.dying) return;
      gameState.restartLevel();
      this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-M', (event: KeyboardEvent) => {
      if (event.repeat) return;
      const muted = sfx.toggleMute();
      bus.emit('toast', { text: muted ? 'Audio muted' : 'Audio enabled' });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  private setupOracleAi(): void {
    const oracle = this.groups.npcs
      .getChildren()
      .find((child) => (child as Npc).npcName.toUpperCase() === 'ORACLE') as Npc | undefined;

    const ctx = {
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      theme: this.levelDef.theme,
      deaths: gameState.deaths,
      fragments: gameState.fragments,
      fragmentsTotal: gameState.fragmentsTotal,
    };

    if (oracle) {
      enhanceNpcDialogue(oracle, ctx);
    }

    if (gameState.deaths >= 2) {
      this.time.delayedCall(600, () => {
        if (!this.finished && !this.dying) requestAdaptiveHint(ctx);
      });
    }
  }

  private activateNearestCheckpoint(x: number, y: number): void {
    for (const child of this.groups.checkpoints.getChildren()) {
      const cp = child as Checkpoint;
      if (Math.hypot(cp.x - x, cp.y - y) < 48) {
        cp.activate(true);
      }
    }
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.markConsumed(coin.spawnIndex);
    gameState.addCoin();
    sfx.play('coin');
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleFragment(fragment: Fragment): void {
    if (!fragment.collect()) return;
    gameState.markConsumed(fragment.spawnIndex);
    gameState.addFragment();
    this.burst(fragment.x, fragment.y, 0x38e1ff, 12);
    this.floatingText(fragment.x, fragment.y - 12, 'FRAGMENT +100', '#38e1ff');
  }

  private handleCheckpoint(checkpoint: Checkpoint): void {
    if (!checkpoint.activate()) return;
    gameState.reachCheckpoint(this.levelDef.id, checkpoint.x, checkpoint.y - 18);
    this.burst(checkpoint.x, checkpoint.y - 24, 0x7ef2d0, 12);
    this.floatingText(checkpoint.x, checkpoint.y - 44, 'CHECKPOINT', '#7ef2d0');
    bus.emit('checkpoint:reached', { levelId: this.levelDef.id });
    bus.emit('toast', { text: 'Checkpoint reached. Progress saved for this run.' });
  }

  private handleBreakable(block: BreakableBlock): void {
    if (!block.shatter()) return;
    this.player.extendDash(55);
    gameState.addScore(25);
    this.floatingText(block.x, block.y - 10, '+25', '#ff8ba5');
    this.shake(65, 0.004);
    this.triggerHitstop(30);
  }

  private handleProjectile(packet: Packet): void {
    if (!packet.active) return;

    if (this.player.isDashing) {
      packet.pop(0x38e1ff);
      gameState.addScore(25);
      sfx.play('stomp');
      this.floatingText(packet.x, packet.y - 10, 'DEFLECT +25', '#7ef2d0');
      return;
    }

    packet.pop(0xff5470);
    if (!this.player.hurt(packet.x, this.time.now)) return;
    this.burst(this.player.x, this.player.y, 0xff6b6b, 6);
    this.shake(110, 0.006);
    if (!gameState.loseLife()) this.dieOnFinalLife();
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping || player.isDashing) {
      const bonus = player.isDashing ? enemy.points + 50 : enemy.points;
      enemy.kill();
      gameState.markConsumed(enemy.spawnIndex);
      if (stomping && !player.isDashing) player.bounce();
      gameState.addScore(bonus);
      sfx.play('stomp');
      this.burst(enemy.x, enemy.y, 0x9a6cff, 10);
      this.floatingText(enemy.x, enemy.y - 12, `+${bonus}`, '#ffd166');
      this.shake(75, 0.004);
      this.triggerHitstop(32);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    this.burst(player.x, player.y, 0xff6b6b, 6);
    this.shake(100, 0.006);
    if (!gameState.loseLife()) this.dieOnFinalLife();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (this.finished || this.dying || player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 7);
  }

  /* ------------------------------------------------------------- state */

  private dieOnFinalLife(): void {
    if (this.dying || this.finished) return;
    this.dying = true;
    this.player.kill();
    this.shake(140, 0.009);
    bus.emit('game:over', {
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
    });
    this.time.delayedCall(620, () => this.finishRun('gameover'));
  }

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    const alive = gameState.loseLife();
    this.shake(140, 0.009);

    if (!alive) {
      bus.emit('game:over', {
        levelId: this.levelDef.id,
        coins: gameState.coins,
        score: gameState.score,
      });
    }

    this.time.delayedCall(780, () => {
      if (alive) {
        gameState.rollbackForRespawn();
        this.scene.restart({ levelId: this.levelDef.id });
      } else {
        this.finishRun('gameover');
      }
    });
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    const parSeconds = this.levelDef.parTime ?? defaultParSeconds(this.level.widthTiles);
    const rank = computeRank({
      timeMs: gameState.levelTimeMs,
      parSeconds,
      deaths: gameState.deaths,
      fragments: gameState.fragments,
      fragmentsTotal: gameState.fragmentsTotal,
    });

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      fragments: gameState.fragments,
      timeMs: gameState.levelTimeMs,
      rank,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    sfx.play('complete');
    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 20);
    if (!prefersReducedMotion()) this.cameras.main.flash(140, 126, 242, 208);

    this.time.delayedCall(550, () => this.finishRun('complete', rank));
  }

  private finishRun(outcome: RunResult['outcome'], rank?: RunResult['rank']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      timeMs: gameState.levelTimeMs,
      fragments: gameState.fragments,
      fragmentsTotal: gameState.fragmentsTotal,
      deaths: gameState.deaths,
      rank,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  pauseGame(): void {
    if (this.finished || this.dying || !this.scene.isActive()) return;
    input.clearTransient();
    this.scene.pause(SCENES.HUD);
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
    this.scene.bringToTop(SCENES.PAUSE);
  }

  /* -------------------------------------------------------- platform ride */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      const carried = clampPlatformCarry(body, dx, dy, this.getCarryObstacles());
      if (carried.dx !== 0) {
        this.player.x += carried.dx;
        body.position.x += carried.dx;
      }
      if (carried.dy !== 0) {
        this.player.y += carried.dy;
        body.position.y += carried.dy;
      }
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  private getCarryObstacles(): Phaser.Physics.Arcade.StaticBody[] {
    const obstacles: Phaser.Physics.Arcade.StaticBody[] = [];
    for (const child of this.level.solids.getChildren()) {
      const solidBody = (
        child as Phaser.GameObjects.GameObject & { body?: Phaser.Physics.Arcade.StaticBody }
      ).body;
      if (solidBody?.enable) obstacles.push(solidBody);
    }
    if (!this.player.isDashing) {
      for (const child of this.groups.breakables.getChildren()) {
        const breakableBody = (child as BreakableBlock).body;
        if (breakableBody?.enable) obstacles.push(breakableBody);
      }
    }
    return obstacles;
  }

  /* ------------------------------------------------------------ effects */

  private shake(duration: number, intensity: number): void {
    if (!prefersReducedMotion()) this.cameras.main.shake(duration, intensity);
  }

  private triggerHitstop(ms: number): void {
    this.hitstopUntil = this.time.now + ms;
    this.physics.world.pause();
    this.time.delayedCall(ms, () => {
      if (this.scene.isActive() && !this.finished && !this.dying) {
        this.physics.world.resume();
      }
    });
  }

  private floatingText(x: number, y: number, label: string, color: string): void {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color,
        stroke: '#06121f',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 2);

    this.tweens.add({
      targets: txt,
      y: y - 24,
      alpha: 0,
      duration: 620,
      ease: 'Quad.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
