import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { sfx } from '@/core/audio';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Cipher Fragment — rare optional collectible (3 per stage) required for an
 * S-rank clear and worth +100 bonus score.
 */
export class Fragment extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;
  spawnIndex?: number;

  constructor(scene: GameScene, x: number, y: number, spawnIndex?: number) {
    super(scene, x, y, TEX.fragment);
    this.spawnIndex = spawnIndex;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items);
    scene.groups.fragments.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(1, 1);

    scene.tweens.add({
      targets: this,
      y: y - 5,
      scale: 1.12,
      duration: 820,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    sfx.play('fragment');

    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 26,
      alpha: 0,
      scale: 2,
      duration: 280,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
