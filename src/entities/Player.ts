import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { sfx } from '@/core/audio';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * Base character controller: acceleration, variable jump, coyote time,
 * jump buffer, one-way drop-through (`S` / ArrowDown), squash & stretch,
 * stomp bounce, hurt knockback and death animation.
 *
 * Subclassed by `BitPlayer` in `src/content/player.ts` for Double Jump + Data Dash.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;
  isDashing = false;

  protected coyote = 0;
  protected buffer = 0;
  protected jumpCutDone = true;
  protected invulnUntil = 0;
  protected facing = 1;
  private dropThroughUntil = 0;
  private wasOnGround = false;
  /** Keep the hurt frame on screen briefly instead of overwriting it next frame. */
  private hurtAnimUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    // Walls at the level's left/right edges; LevelManager leaves the bottom
    // edge open so pits still kill.
    this.body.setCollideWorldBounds(true);
    this.play(PLAYER_ANIM.idle);
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  /** True when the player is holding Down to drop through a one-way platform. */
  wantsDropThrough(): boolean {
    return !this.dead && !this.isDashing && input.down;
  }

  /** Called by the one-way platform collider when a drop-through begins. */
  beginDropThrough(time: number): void {
    this.dropThroughUntil = time + 240;
    this.coyote = 0;
    if (this.body.velocity.y < 110) {
      this.body.setVelocityY(110);
    }
  }

  /** True briefly after dropping off a one-way platform so BIT passes cleanly. */
  isDroppingThrough(time: number): boolean {
    return time < this.dropThroughUntil;
  }

  /** Optional hook so shattering blocks can extend an active dash. */
  extendDash(_extraMs: number): void {
    // Implemented in BitPlayer.
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down && this.body.velocity.y >= 0;

    if (onGround && !this.wasOnGround) {
      this.onGroundLanded();
    }
    this.wasOnGround = onGround;

    // While a dash is active, the subclass drives velocity directly.
    if (!this.isDashing) {
      this.body.setMaxVelocity(
        TUNING.maxRun * 2.2,
        Math.max(TUNING.maxFall, -this.body.velocity.y),
      );

      this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
      if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
      else this.buffer = Math.max(0, this.buffer - delta);

      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const target = dir * TUNING.maxRun;
      const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
      this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

      if (dir !== 0) {
        this.facing = dir;
        this.setFlipX(dir < 0);
      }

      if (this.buffer > 0) {
        if (this.coyote > 0) {
          this.body.setVelocityY(-TUNING.jumpVelocity);
          this.buffer = 0;
          this.coyote = 0;
          this.jumpCutDone = false;
          this.squash(0.84, 1.18);
          sfx.play('jump');
        } else if (this.tryAirJump()) {
          this.buffer = 0;
          this.jumpCutDone = false;
        }
      }

      if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
        this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
        this.jumpCutDone = true;
      }
    }

    // --- animation -------------------------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (time < this.hurtAnimUntil) {
      this.play(PLAYER_ANIM.hurt, true);
    } else if (!onGround) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (vx > 18) {
      this.play(PLAYER_ANIM.run, true);
    } else {
      this.play(PLAYER_ANIM.idle, true);
    }

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  /** Hook called the frame the player touches ground after being airborne. */
  protected onGroundLanded(): void {
    this.squash(1.16, 0.86);
  }

  /** Extension hook for extra air jumps. */
  protected tryAirJump(): boolean {
    return false;
  }

  /** Quick squash & stretch juice returning smoothly to (1, 1). */
  protected squash(sx: number, sy: number): void {
    this.scene.tweens.killTweensOf(this);
    this.setScale(sx, sy);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      duration: 110,
      ease: 'Quad.easeOut',
    });
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
    this.squash(0.82, 1.2);
  }

  springBounce(): void {
    // The pad supplies the launch, so a buffered jump cannot cut it short.
    this.coyote = 0;
    this.buffer = 0;
    input.consumeJump();
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = true;
    this.squash(0.78, 1.28);
    sfx.play('spring');
  }

  /** Take a hit. Returns false when still invulnerable (nothing happened). */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time) || this.isDashing) return false;

    this.invulnUntil = time + TUNING.invulnMs;
    this.hurtAnimUntil = time + 280;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);
    sfx.play('hurt');

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => {
      if (this.active) this.clearTint();
    });
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.isDashing = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.hurt, true);
    this.setTint(0xff6b6b);
    sfx.play('death');
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }
}
