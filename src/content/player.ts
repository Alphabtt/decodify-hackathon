import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { sfx } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Player } from '@/entities/Player';
import { input } from '@/systems/InputManager';
import type { GameScene } from '@/scenes/GameScene';

export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/**
 * BIT — Decodify's debugger hero.
 *
 * Abilities over the base controller:
 *  - Double Jump: one mid-air packet boost refilled on landing or stomping.
 *  - Data Dash (`Shift` / `X` / `K`): delta-timed horizontal burst (immune to
 *    hitstop distance loss) that leaves cyan afterimages, shatters
 *    BreakableBlocks with momentum extension, and slices enemies/packets.
 */
export class BitPlayer extends Player {
  private airJumps = 1;
  private dashCharges = 1;
  private dashRemainingMs = 0;
  private dashCooldownMsLeft = 0;
  private ghostTimerMs = 0;
  private dashReadyNotified = true;

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const frameDelta = Math.min(delta, 40);

    if (!this.isDashing && this.dashCooldownMsLeft > 0) {
      this.dashCooldownMsLeft = Math.max(0, this.dashCooldownMsLeft - frameDelta);
    }

    if (this.body.blocked.down && !this.isDashing) {
      this.airJumps = 1;
      this.dashCharges = 1;
    }

    // Trigger Data Dash on Shift / X / K.
    if (
      !this.isDashing &&
      this.dashCharges > 0 &&
      this.dashCooldownMsLeft <= 0 &&
      input.consumeDash()
    ) {
      this.startDash();
    } else if (this.isDashing) {
      input.consumeDash();
    }

    if (this.isDashing) {
      this.dashRemainingMs -= frameDelta;
      if (this.dashRemainingMs <= 0) {
        this.endDash();
      } else {
        this.body.setMaxVelocity(TUNING.dashSpeed * 1.1, TUNING.maxFall);
        this.body.setVelocity(this.facing * TUNING.dashSpeed, 0);
        this.ghostTimerMs -= frameDelta;
        if (this.ghostTimerMs <= 0) {
          this.ghostTimerMs = 28;
          this.spawnAfterimage();
        }
      }
    }

    super.update(time, delta);

    const ready = this.dashCharges > 0 && this.dashCooldownMsLeft <= 0 && !this.isDashing;
    if (ready !== this.dashReadyNotified) {
      this.dashReadyNotified = ready;
      bus.emit('player:dashed', { ready });
    }
  }

  override extendDash(extraMs: number): void {
    if (!this.isDashing) return;
    this.dashRemainingMs = Math.min(TUNING.dashMs + 95, this.dashRemainingMs + extraMs);
  }

  protected override onGroundLanded(): void {
    super.onGroundLanded();
    this.airJumps = 1;
    this.dashCharges = 1;
  }

  protected override tryAirJump(): boolean {
    const boost = TUNING.jumpVelocity * 0.88;
    if (this.airJumps <= 0 || this.body.velocity.y < -boost) return false;
    this.airJumps -= 1;
    this.body.setVelocityY(-boost);
    this.squash(0.82, 1.18);
    sfx.play('airJump');
    this.spawnRing(0x38e1ff);
    return true;
  }

  override bounce(strength?: number): void {
    super.bounce(strength);
    this.airJumps = 1;
    this.dashCharges = 1;
  }

  override springBounce(): void {
    if (this.isDashing) this.endDash();
    super.springBounce();
    this.airJumps = 1;
    this.dashCharges = 1;
  }

  override kill(): void {
    this.body.setAllowGravity(true);
    super.kill();
  }

  private startDash(): void {
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    this.isDashing = true;
    this.dashCharges -= 1;
    this.dashRemainingMs = TUNING.dashMs;
    this.dashCooldownMsLeft = TUNING.dashCooldownMs;
    this.ghostTimerMs = 0;

    this.body.setAllowGravity(false);
    this.body.setMaxVelocity(TUNING.dashSpeed * 1.1, TUNING.maxFall);
    this.body.setVelocity(this.facing * TUNING.dashSpeed, 0);
    this.squash(1.28, 0.78);
    this.setTint(0x9ef7ff);

    sfx.play('dash');
    this.spawnRing(0x7ef2d0);
  }

  private endDash(): void {
    this.isDashing = false;
    this.dashRemainingMs = 0;
    this.body.setAllowGravity(true);
    this.body.setVelocityX(this.facing * TUNING.maxRun * 0.85);
    this.clearTint();
  }

  private spawnAfterimage(): void {
    const ghost = this.scene.add
      .image(this.x, this.y, this.texture.key, this.frame.name)
      .setFlipX(this.flipX)
      .setDepth(DEPTH.player - 1)
      .setTint(0x38e1ff)
      .setAlpha(0.58);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: 0.85,
      scaleY: 0.85,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnRing(color: number): void {
    const emitter = this.scene.add.particles(this.x, this.y + 10, TEX.spark, {
      speed: { min: 45, max: 130 },
      angle: { min: 170, max: 370 },
      lifespan: 240,
      scale: { start: 1.3, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: color,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(8);
    this.scene.time.delayedCall(300, () => emitter.destroy());
  }
}

/** Swap this for your own subclass to change how the hero moves. */
export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new BitPlayer(scene, x, y, PLAYER_SPEC);
}
