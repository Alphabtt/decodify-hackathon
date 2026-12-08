import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { sfx } from '@/core/audio';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Mid-stage terminal checkpoint. Touching it banks collected coins/fragments
 * and sets the respawn position for remaining lives in the stage.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  activated = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.checkpoint, 0);
    this.setOrigin(0.5, 1);
    this.y = y + (scene.level?.tileSize ?? GAME.TILE_SIZE) / 2;
    this.setDepth(DEPTH.items);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(28, 56);
    this.body.setOffset(2, 6);
    scene.groups.checkpoints.add(this);
  }

  activate(silent = false): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setFrame(1);

    if (!silent) {
      sfx.play('checkpoint');
      this.scene.tweens.add({
        targets: this,
        scaleX: 1.18,
        scaleY: 0.9,
        duration: 110,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }
    return true;
  }
}
