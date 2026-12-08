import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { sfx } from '@/core/audio';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { Button } from '@/ui/Button';
import { drawPanel, fitLabel, UI, usesTouch } from '@/ui/presentation';

/** Pause overlay. Runs above the frozen game scene with full keyboard + pointer nav. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private buttons: Button[] = [];
  private actions: Array<() => void> = [];
  private selected = 0;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    this.buttons = [];
    this.actions = [];
    this.selected = 0;
    input.clearTransient();

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI.ink, 0.72).setOrigin(0).setInteractive();

    const center = GAME.WIDTH / 2;
    const touch = usesTouch();
    const portrait = touch && this.scale.parentSize.width < this.scale.parentSize.height;
    const panelWidth = portrait ? 650 : 420;
    drawPanel(
      this.add.graphics(),
      center - panelWidth / 2,
      portrait ? 33 : 70,
      panelWidth,
      portrait ? 474 : 396,
      {
        stroke: UI.cyan,
        cut: 18,
      },
    );
    this.add
      .text(center, portrait ? 76 : 118, 'Paused', {
        fontFamily: GAME.FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: UI.text,
      })
      .setOrigin(0.5);

    const level = this.add
      .text(center, portrait ? 120 : 168, '', {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: UI.muted,
      })
      .setOrigin(0.5);
    fitLabel(level, getLevel(this.levelId)?.name ?? this.levelId, 350);

    const entries: Array<{ label: string; primary?: boolean; run: () => void }> = [
      { label: 'Resume', primary: true, run: () => this.resume() },
      { label: 'Restart level', run: () => this.restart() },
      { label: 'Quit to sector select', run: () => this.quit() },
    ];

    entries.forEach((entry, i) => {
      const btn = new Button(
        this,
        center,
        portrait ? 202 + i * 108 : 230 + i * (touch ? 70 : 60),
        entry.label,
        {
          width: portrait ? 520 : 310,
          height: portrait ? 102 : touch ? 62 : 48,
          fontSize: portrait ? 29 : touch ? 22 : 19,
          primary: entry.primary,
          onClick: entry.run,
        },
      );
      this.buttons.push(btn);
      this.actions.push(entry.run);
    });
    this.select(0);

    if (!touch) {
      this.add
        .text(center, 420, '↑ / ↓  Choose    Enter  Confirm    Esc  Resume', {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: UI.muted,
        })
        .setOrigin(0.5);
    }

    this.input.keyboard?.on('keydown-UP', () => this.move(-1));
    this.input.keyboard?.on('keydown-W', () => this.move(-1));
    this.input.keyboard?.on('keydown-DOWN', () => this.move(1));
    this.input.keyboard?.on('keydown-S', () => this.move(1));
    const shortcuts: Record<string, () => void> = {
      ENTER: () => this.actions[this.selected]?.(),
      SPACE: () => this.actions[this.selected]?.(),
      ESC: () => this.resume(),
      P: () => this.resume(),
      R: () => this.restart(),
      M: () => sfx.toggleMute(),
      Q: () => this.quit(),
    };
    for (const [key, activate] of Object.entries(shortcuts)) {
      this.input.keyboard?.on(`keydown-${key}`, (event: KeyboardEvent) => {
        if (!event.repeat) activate();
      });
    }
  }

  private select(index: number): void {
    this.selected = (index + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((btn, i) => btn.setSelected(i === this.selected));
  }

  private move(delta: number): void {
    sfx.play('select');
    this.select(this.selected + delta);
  }

  private resume(): void {
    input.clearTransient();
    this.scene.resume(SCENES.GAME);
    this.scene.resume(SCENES.HUD);
    this.scene.stop();
  }

  private restart(): void {
    gameState.restartLevel();
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
