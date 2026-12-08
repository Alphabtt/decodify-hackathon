import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { PLAYER_SPEC } from '@/content/player';
import { registerAnimations } from '@/core/animations';
import { sfx } from '@/core/audio';
import { createBackground } from '@/core/background';
import { createGameTextures, TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { hex, prefersReducedMotion, UI, usesTouch } from '@/ui/presentation';

/**
 * Boot: build the generated art and restore tuning, then move on.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: registers animations after optional external files load.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // External art or audio can be preloaded here if desired.
  }

  create(): void {
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

// Bitmap lettering for the title, drawn on the same pixel grid as BIT's sprite.
const WORDMARK = 'DECODIFY';
const LETTERS: Record<string, string[]> = {
  D: ['11110', '11011', '11011', '11011', '11011', '11011', '11110'],
  E: ['11111', '11000', '11000', '11110', '11000', '11000', '11111'],
  C: ['01111', '11000', '11000', '11000', '11000', '11000', '01111'],
  O: ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  I: ['11111', '01110', '01110', '01110', '01110', '01110', '11111'],
  F: ['11111', '11000', '11000', '11110', '11000', '11000', '11000'],
  Y: ['11011', '11011', '11011', '01110', '00100', '00100', '00100'],
};

const RESET_HINT = 'Press R twice to reset progress';

export class TitleScene extends Phaser.Scene {
  private resetTimer?: Phaser.Time.TimerEvent;
  private resetArmed = false;
  private resetLabel!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    this.resetTimer = undefined;
    this.resetArmed = false;

    const touch = usesTouch();
    createBackground(this, resolveTheme('neon'), GAME.WIDTH);
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI.ink, 0.48).setOrigin(0);
    sfx.playMusic('title');

    this.drawHero();
    this.drawWordmark();

    this.add.text(61, 215, 'Hack the Grid', {
      fontFamily: GAME.FONT,
      fontSize: '38px',
      fontStyle: 'bold',
      color: UI.text,
    });
    this.add.text(64, 275, 'Guide BIT to the exit portal.\nFind cipher fragments along the way.', {
      fontFamily: GAME.FONT,
      fontSize: '20px',
      lineSpacing: 3,
      color: UI.muted,
    });

    const playButton = new Button(this, 178, 369, 'Play', {
      width: 228,
      height: 58,
      fontSize: 23,
      primary: true,
      onClick: () => this.play(),
    });
    if (!touch) {
      this.add
        .text(playButton.x + playButton.width / 2 + 18, playButton.y, 'Enter', {
          fontFamily: GAME.MONO,
          fontSize: '15px',
          color: UI.muted,
        })
        .setOrigin(0, 0.5);
    }

    const audioLabel = () => (sfx.isMuted ? 'Audio off' : 'Audio on');
    const toggleAudio = () => {
      sfx.toggleMute();
      muteButton.setLabel(audioLabel());
    };
    const muteButton = new Button(this, 834, 54, audioLabel(), {
      width: 124,
      height: 42,
      fontSize: 17,
      onClick: toggleAudio,
    });
    if (!touch) {
      this.add
        .text(758, 54, 'M', { fontFamily: GAME.MONO, fontSize: '15px', color: UI.muted })
        .setOrigin(1, 0.5);
    }

    const rule = this.add.graphics().lineStyle(1, UI.line);
    rule.lineBetween(64, 427, 896, 427);
    if (!touch) this.drawControlGuide();

    this.add
      .text(64, 508, 'Team JnU_Noobs · DD-2026-FB41B345', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        color: UI.muted,
      })
      .setOrigin(0, 0.5);
    this.resetLabel = this.add
      .text(896, 508, touch ? '' : RESET_HINT, {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: UI.muted,
      })
      .setOrigin(1, 0.5);

    const keyboard = this.input.keyboard;
    for (const key of ['ENTER', 'SPACE', 'Z', 'W', 'UP']) {
      keyboard?.on(`keydown-${key}`, (event: KeyboardEvent) => {
        if (!event.repeat) this.play();
      });
    }
    this.input.on('pointerdown', () => this.play());
    keyboard?.on('keydown-R', (event: KeyboardEvent) => {
      if (!event.repeat) this.resetProgress();
    });
    keyboard?.on('keydown-M', (event: KeyboardEvent) => {
      if (!event.repeat) toggleAudio();
    });
  }

  private drawWordmark(): void {
    const size = 9;
    const mark = this.add.graphics().fillStyle(UI.cyan);
    Array.from(WORDMARK).forEach((letter, index) => {
      LETTERS[letter].forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === '1')
            mark.fillRect(64 + (index * 6 + x) * size, 140 + y * size, size, size);
        }
      });
    });
  }

  private drawHero(): void {
    const centerX = 709;
    const centerY = 234;
    const chamber = this.add.graphics();
    chamber.fillStyle(UI.ink, 0.92).fillCircle(centerX, centerY, 138);
    chamber.fillStyle(UI.cyan, 0.09).fillCircle(centerX, centerY, 114);
    chamber.lineStyle(1, UI.cyan, 0.34).strokeCircle(centerX, centerY, 138);
    chamber.lineStyle(2, UI.cyan, 0.45).strokeCircle(centerX, centerY, 115);
    chamber.lineStyle(1, UI.cyan, 0.2).strokeCircle(centerX, centerY, 94);

    chamber.lineStyle(2, UI.cyan, 0.65);
    chamber.strokePoints([
      { x: 556, y: 183 },
      { x: 556, y: 135 },
      { x: 589, y: 102 },
      { x: 637, y: 102 },
    ]);
    chamber.strokePoints([
      { x: 862, y: 285 },
      { x: 862, y: 333 },
      { x: 829, y: 366 },
      { x: 781, y: 366 },
    ]);
    chamber.fillStyle(UI.gold).fillRect(553, 181, 6, 6).fillRect(859, 282, 6, 6);
    chamber.fillStyle(UI.ink, 0.7).fillEllipse(centerX, centerY + 91, 116, 19);
    chamber.lineStyle(1, UI.cyan, 0.5).strokeEllipse(centerX, centerY + 91, 116, 19);

    const hero = this.add.sprite(centerX, centerY + 6, PLAYER_SPEC.texture, 0).setScale(7);
    this.add.image(centerX - 112, centerY - 42, TEX.fragment).setScale(1.65);
    this.add.image(centerX + 108, centerY + 42, TEX.fragment).setScale(1.65);
    if (prefersReducedMotion()) return;

    this.tweens.add({
      targets: hero,
      y: hero.y - 8,
      duration: 1250,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private drawControlGuide(): void {
    const controls = [
      ['A / D', 'Move'],
      ['Space', 'Jump twice'],
      ['Shift', 'Data dash'],
      ['S / ↓', 'Drop through'],
    ];

    controls.forEach(([keys, action], index) => {
      const x = 64 + index * 211;
      this.add.rectangle(x, 460, 75, 29, UI.raised).setOrigin(0, 0.5).setStrokeStyle(1, UI.line);
      this.add
        .text(x + 37, 460, keys, { fontFamily: GAME.MONO, fontSize: '14px', color: hex(UI.mint) })
        .setOrigin(0.5);
      this.add
        .text(x + 86, 460, action, { fontFamily: GAME.FONT, fontSize: '17px', color: UI.text })
        .setOrigin(0, 0.5);
    });
  }

  private play(): void {
    sfx.play('select');
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    this.resetTimer?.remove();
    if (this.resetArmed) {
      save.reset();
      this.resetArmed = false;
      this.resetLabel.setText('Progress erased').setColor(hex(UI.mint));
    } else {
      this.resetArmed = true;
      this.resetLabel.setText('Press R again to erase saved progress').setColor(hex(UI.rose));
    }
    this.resetTimer = this.time.delayedCall(2600, () => {
      this.resetArmed = false;
      this.resetLabel.setText(usesTouch() ? '' : RESET_HINT).setColor(UI.muted);
    });
  }
}
