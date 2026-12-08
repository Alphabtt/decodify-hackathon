import { sfx } from '@/core/audio';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { Packet } from '@/entities/Packet';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Firewall Sentry: stationary armored turret that detects BIT horizontally,
 * telegraphs with a bright flash, and fires a `Packet` projectile.
 * Can be stomped from above or sliced with Data Dash.
 */
export class FirewallSentry extends Enemy {
  private dir = -1;
  private nextShotAt = 0;
  private telegraphing = false;

  constructor(scene: GameScene, x: number, y: number, spawnIndex?: number) {
    super(scene, x, y, TEX.sentry, 0);
    this.spawnIndex = spawnIndex;
    this.points = 200;
    this.speed = 0;

    scene.groups.enemies.add(this);
    this.body.setSize(24, 24);
    this.body.setOffset(4, 8);
    this.body.setImmovable(true);
    this.body.pushable = false;
    // Immovable bodies are never separated from (also immovable) static tiles,
    // so with gravity on the sentry fell straight through the floor. It is a
    // fixed turret: keep it where the level places it.
    this.body.setAllowGravity(false);
  }

  protected tick(time: number, _delta: number): void {
    this.setVelocityX(0);

    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    if (!player || player.dead) return;

    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);
    this.dir = dx < 0 ? -1 : 1;
    this.setFlipX(this.dir > 0);

    if (Math.abs(dx) > 420 || dy > 160) return;

    if (!this.telegraphing && time >= this.nextShotAt) {
      this.telegraphing = true;
      this.nextShotAt = time + 2200;
      this.setTint(0xffd166);

      this.scene.time.delayedCall(340, () => {
        this.telegraphing = false;
        if (!this.alive || !this.active) return;
        this.clearTint();
        const muzzleX = this.x + this.dir * 16;
        new Packet(gameScene, muzzleX, this.y + 1, this.dir);
        sfx.play('shoot');
      });
    }
  }
}
