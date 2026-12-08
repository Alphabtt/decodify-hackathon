import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Red firewall packet fired horizontally by a `FirewallSentry`.
 * Hurts BIT on impact, or can be sliced/deflected mid-dash for +25 points.
 */
export class Packet extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  private readonly speed = 215;

  constructor(scene: GameScene, x: number, y: number, dir: number) {
    super(scene, x, y, TEX.packet);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies + 1);

    scene.groups.projectiles.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(10, 10);
    this.body.setOffset(1, 1);
    this.body.setVelocityX(dir * this.speed);

    scene.time.delayedCall(2800, () => {
      if (this.active) this.destroy();
    });
  }

  pop(tint = 0xff5470): void {
    if (!this.active) return;
    const emitter = this.scene.add.particles(this.x, this.y, TEX.spark, {
      speed: { min: 40, max: 130 },
      angle: { min: 0, max: 360 },
      lifespan: 220,
      scale: { start: 1.2, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(6);
    this.scene.time.delayedCall(260, () => emitter.destroy());
    this.destroy();
  }
}
