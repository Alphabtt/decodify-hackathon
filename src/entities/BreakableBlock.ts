import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { sfx } from '@/core/audio';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A corrupted block that is solid to normal movement, but shatters on a
 * Data Dash (`Shift` / `X` / `K`). Rewards exploration and movement mastery.
 */
export class BreakableBlock extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private broken = false;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    readonly tileX: number,
    readonly tileY: number,
  ) {
    super(scene, x, y, TEX.breakable);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles + 1);
    scene.groups.breakables.add(this);
  }

  shatter(): boolean {
    if (this.broken) return false;
    this.broken = true;
    this.body.enable = false;

    const gameScene = this.scene as GameScene;
    gameScene.level?.clearTileAt(this.tileX, this.tileY);
    sfx.play('shatter');

    const emitter = this.scene.add.particles(this.x, this.y, TEX.spark, {
      speed: { min: 70, max: 220 },
      angle: { min: 0, max: 360 },
      lifespan: 380,
      gravityY: 540,
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [0xff3d81, 0x38e1ff, 0x5a1d66],
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(14);
    this.scene.time.delayedCall(500, () => emitter.destroy());

    this.destroy();
    return true;
  }
}
