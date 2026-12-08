import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { PLAYER_SPEC } from '@/content/player';
import { sfx } from '@/core/audio';
import { createBackground } from '@/core/background';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { drawPanel, fitLabel, hex, RANK_COLORS, UI, usesTouch } from '@/ui/presentation';
import { defaultParSeconds, formatTime } from '@/utils/rank';
import type { RunResult } from '@/types';

const LEFT = 64;
const WIDTH = GAME.WIDTH - 2 * LEFT;

/** Results and next steps for a sector clear or an exhausted run. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private buttons: Button[] = [];
  private actions: Array<() => void> = [];
  private selected = 0;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    this.buttons = [];
    this.actions = [];
    this.selected = 0;

    const complete = data.outcome === 'complete';
    const touch = usesTouch();
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const accent = complete ? UI.mint : UI.rose;
    const par = level?.parTime ?? defaultParSeconds(level?.map[0]?.length ?? 60);

    createBackground(this, resolveTheme(level?.theme), GAME.WIDTH);
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI.ink, 0.91).setOrigin(0);
    this.add.text(LEFT - 2, 36, complete ? 'Sector decoded' : 'System crash', {
      fontFamily: GAME.FONT,
      fontSize: '55px',
      fontStyle: 'bold',
      color: hex(accent),
    });
    const name = this.add.text(LEFT, 108, '', {
      fontFamily: GAME.FONT,
      fontSize: '23px',
      color: UI.text,
    });
    fitLabel(name, level?.name ?? data.levelId, WIDTH);

    this.drawReport(data, par, accent);

    const best = complete ? save.bestFor(data.levelId) : undefined;
    if (best) {
      const bestParts = [
        best.rank && `Rank ${best.rank}`,
        best.timeMs !== undefined && formatTime(best.timeMs),
        best.fragments !== undefined && `${best.fragments}/${data.fragmentsTotal ?? 0} fragments`,
        `${best.score} pts`,
      ].filter(Boolean);
      const bestLine = this.add.text(LEFT, 383, '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: UI.muted,
      });
      fitLabel(bestLine, `Personal bests  ·  ${bestParts.join('  ·  ')}`, WIDTH);
    }

    const choices: Array<{ label: string; run: () => void }> = [];
    if (complete && next) {
      choices.push(
        { label: `Next · ${next.name}`, run: () => this.startNext(next.id) },
        { label: 'Replay sector', run: () => this.retry() },
        { label: 'Sector select', run: () => this.toSelect() },
      );
    } else if (complete) {
      choices.push(
        { label: 'Sector select', run: () => this.toSelect() },
        { label: 'Replay sector', run: () => this.retry() },
      );
    } else {
      choices.push(
        { label: 'Try again', run: () => this.retry() },
        { label: 'Sector select', run: () => this.toSelect() },
      );
    }

    const gap = 16;
    const width = (WIDTH - gap * (choices.length - 1)) / choices.length;
    choices.forEach((choice, index) => {
      const x = LEFT + width / 2 + index * (width + gap);
      this.buttons.push(
        new Button(this, x, touch ? 460 : 454, choice.label, {
          width,
          height: touch ? 100 : 54,
          fontSize: touch ? 23 : 19,
          primary: index === 0,
          onClick: choice.run,
        }),
      );
      this.actions.push(choice.run);
    });
    this.select(0);

    if (!touch) {
      this.add.text(
        LEFT,
        502,
        'Arrows  Choose     Enter  Confirm     R  Replay     Esc  Sector select',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: UI.muted,
        },
      );
    }
    this.bindKeys();
  }

  private drawReport(data: RunResult, par: number, accent: number): void {
    const complete = data.outcome === 'complete';
    const report = this.add.graphics();
    drawPanel(report, LEFT, 156, WIDTH, 211, { cut: 14 });
    report.lineStyle(1, UI.line).lineBetween(271, 178, 271, 346);
    report.lineBetween(296, 252, 866, 252);
    report.lineStyle(2, accent).lineBetween(LEFT + 1, 157, LEFT + 56, 157);

    if (complete && data.rank) {
      this.add
        .text(168, 246, data.rank, {
          fontFamily: GAME.FONT,
          fontSize: '96px',
          fontStyle: 'bold',
          color: RANK_COLORS[data.rank],
        })
        .setOrigin(0.5);
      this.label(168, 309, 'Rank').setOrigin(0.5);
    } else if (!complete) {
      this.add.sprite(168, 239, PLAYER_SPEC.texture, PLAYER_SPEC.anims.hurt[0]).setScale(4);
      this.label(168, 309, 'Out of lives').setOrigin(0.5);
    } else {
      this.label(168, 258, 'Sector clear').setOrigin(0.5);
    }

    this.label(295, 184, complete ? 'Clear time' : 'Time played');
    this.value(295, 207, data.timeMs !== undefined ? formatTime(data.timeMs) : '—', 31);

    if (complete) {
      const status =
        data.timeMs === undefined ? '' : data.timeMs <= par * 1000 ? ' · Met' : ' · Missed';
      this.label(860, 226, `Par ${par}s${status}`).setOrigin(1, 0.5);
    }

    const deaths = data.deaths ?? 0;
    const cells = [
      ['Fragments', `${data.fragments ?? 0}/${data.fragmentsTotal ?? 0}`],
      ['Coins', String(data.coins)],
      ['Score', String(data.score)],
      ['Lives left', String(data.lives)],
    ];
    cells.forEach(([label, value], index) => {
      const x = 295 + index * 146;
      this.label(x, 275, label);
      this.value(x, 297, value, 25);
    });
    if (complete)
      this.label(860, 337, `${deaths} ${deaths === 1 ? 'death' : 'deaths'}`).setOrigin(1, 0.5);
  }

  private label(x: number, y: number, text: string): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, {
      fontFamily: GAME.FONT,
      fontSize: '16px',
      color: UI.muted,
    });
  }

  private value(x: number, y: number, text: string, size: number): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, {
      fontFamily: GAME.MONO,
      fontSize: `${size}px`,
      color: UI.text,
    });
  }

  private bindKeys(): void {
    const keyboard = this.input.keyboard;
    for (const key of ['UP', 'W', 'LEFT', 'A']) keyboard?.on(`keydown-${key}`, () => this.move(-1));
    for (const key of ['DOWN', 'S', 'RIGHT', 'D'])
      keyboard?.on(`keydown-${key}`, () => this.move(1));

    const shortcuts: Record<string, () => void> = {
      ENTER: () => this.actions[this.selected]?.(),
      SPACE: () => this.actions[this.selected]?.(),
      ESC: () => this.toSelect(),
      R: () => this.retry(),
      M: () => sfx.toggleMute(),
    };
    for (const [key, activate] of Object.entries(shortcuts)) {
      keyboard?.on(`keydown-${key}`, (event: KeyboardEvent) => {
        if (!event.repeat) activate();
      });
    }
  }

  private select(index: number): void {
    this.selected = (index + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((button, i) => button.setSelected(i === this.selected));
  }

  private move(delta: number): void {
    sfx.play('select');
    this.select(this.selected + delta);
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
