import Phaser from 'phaser';
import { generateAiSector } from '@/ai/sectorGenerator';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { sfx } from '@/core/audio';
import { createBackground } from '@/core/background';
import { TEX } from '@/core/textures';
import { registerLevel, WORLDS } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { drawPanel, fitLabel, hex, RANK_COLORS, UI, usesTouch } from '@/ui/presentation';
import { formatTime } from '@/utils/rank';
import type { LevelDef } from '@/types';

const MARGIN = 64;
const CARD_WIDTH = 266;
const CARD_HEIGHT = 116;
const CARD_GAP = 17;
const AI_COLOR = 0xf58dbd;

interface Card {
  level?: LevelDef;
  row: number;
  frame: Phaser.GameObjects.Graphics;
  accent: number;
  locked: boolean;
  detail: string;
  status?: Phaser.GameObjects.Text;
}

export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private generation?: symbol;
  private detail!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.selected = 0;
    this.generation = undefined;

    createBackground(this, resolveTheme('neon'), GAME.WIDTH);
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI.ink, 0.7).setOrigin(0);
    sfx.playMusic('title');

    this.add.text(MARGIN - 2, 26, 'Choose a sector', {
      fontFamily: GAME.FONT,
      fontSize: '47px',
      fontStyle: 'bold',
      color: UI.text,
    });
    this.add.text(MARGIN, 83, 'Clear each sector to unlock the next.', {
      fontFamily: GAME.FONT,
      fontSize: '18px',
      color: UI.muted,
    });

    new Button(this, 833, 56, 'Back to title', {
      width: 126,
      height: 44,
      fontSize: 16,
      onClick: () => this.scene.start(SCENES.TITLE),
    });

    const campaign = WORLDS.flatMap((world) => world.levels);
    WORLDS.forEach((world, row) => {
      const y = 199 + row * 164;
      const header = this.add
        .text(MARGIN, y - 81, world.name, {
          fontFamily: GAME.FONT,
          fontSize: '17px',
          fontStyle: 'bold',
          color: hex(row === 0 ? UI.mint : UI.cyan),
        })
        .setOrigin(0, 0.5);
      const rule = this.add.graphics().lineStyle(1, UI.line);
      rule.lineBetween(MARGIN + header.width + 16, y - 80, GAME.WIDTH - MARGIN, y - 80);

      world.levels.forEach((level, column) => {
        const previous = campaign[campaign.indexOf(level) - 1];
        this.createLevelCard(level, previous, column, row, y);
      });
      if (row === WORLDS.length - 1) this.createAiCard(world.levels.length, row, y);
    });

    this.add
      .rectangle(MARGIN, 454, GAME.WIDTH - 2 * MARGIN, 37, UI.ink)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, UI.line);
    this.detail = this.add
      .text(MARGIN + 13, 454, '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: UI.text,
      })
      .setOrigin(0, 0.5);

    if (!usesTouch()) {
      this.add
        .text(
          MARGIN,
          503,
          'Arrows / WASD Select   Enter Play   1–5 Quick play   G Generate   U Unlock all   M Audio   Esc Back',
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: UI.muted,
          },
        )
        .setOrigin(0, 0.5);
    }

    this.select(0);
    this.bindKeys(campaign);
  }

  private createLevelCard(
    level: LevelDef,
    previous: LevelDef | undefined,
    column: number,
    row: number,
    y: number,
  ): void {
    const unlocked = save.isUnlocked(level.id);
    const best = save.bestFor(level.id);
    const theme = resolveTheme(level.theme);
    const edge = -CARD_WIDTH / 2 + 15;
    const fragmentsTotal =
      level.objects?.filter((object) => object.type === 'fragment').length ?? 0;
    const bestDetails = [
      best?.rank && `Rank ${best.rank}`,
      best?.timeMs !== undefined && formatTime(best.timeMs),
      best?.fragments !== undefined && `${best.fragments}/${fragmentsTotal} fragments`,
      best && `${best.score} pts`,
    ].filter(Boolean);

    const id = this.cardLabel(edge, -38, level.id, UI.muted, 14, true);
    const state = best?.rank && unlocked ? `Rank ${best.rank}` : unlocked ? 'Available' : 'Locked';
    const stateColor =
      unlocked && best?.rank ? RANK_COLORS[best.rank] : unlocked ? hex(UI.mint) : UI.muted;
    const indicator = this.cardLabel(-edge, -38, state, stateColor, 14).setOrigin(1, 0.5);
    const name = this.cardLabel(edge, -7, '', UI.text, 23).setFontStyle('bold');
    fitLabel(name, level.name, CARD_WIDTH - 30);
    const stat = this.cardLabel(
      edge,
      32,
      best?.timeMs !== undefined
        ? formatTime(best.timeMs)
        : best
          ? 'Cleared'
          : unlocked
            ? 'Play sector'
            : previous
              ? `Clear ${previous.id}`
              : '',
      unlocked ? hex(UI.mint) : UI.muted,
      14,
      best?.timeMs !== undefined,
    );
    const preview = this.drawPreview(level);
    const detail = unlocked
      ? best
        ? `Personal bests  ·  ${bestDetails.join('  ·  ')}`
        : 'For S rank, beat par time, collect every fragment, and finish without a death.'
      : previous
        ? `Clear ${previous.name} to unlock ${level.name}.`
        : `${level.name} is locked.`;

    this.addCard(column, row, y, { level, locked: !unlocked, accent: theme.accent, detail }, [
      id,
      indicator,
      name,
      stat,
      preview,
    ]);
  }

  private createAiCard(column: number, row: number, y: number): void {
    const edge = -CARD_WIDTH / 2 + 15;
    const source = this.cardLabel(edge, -38, 'AI or offline generation', hex(AI_COLOR), 14);
    const name = this.cardLabel(edge, -7, 'Infinite Sector', UI.text, 23).setFontStyle('bold');
    const status = this.cardLabel(edge, 32, 'Generate & play', hex(AI_COLOR), 15);
    const fragment = this.add.image(99, 23, TEX.fragment).setScale(1.5);
    this.addCard(
      column,
      row,
      y,
      {
        locked: false,
        accent: AI_COLOR,
        detail: 'Generate a new stage. Offline generation is available.',
        status,
      },
      [source, name, status, fragment],
    );
  }

  private cardLabel(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    mono = false,
  ): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, text, {
        fontFamily: mono ? GAME.MONO : GAME.FONT,
        fontSize: `${size}px`,
        color,
      })
      .setOrigin(0, 0.5);
  }

  private drawPreview(level: LevelDef): Phaser.GameObjects.Graphics {
    const preview = this.add.graphics();
    const palette = resolveTheme(level.theme);
    const x = 23;
    const y = 12;
    const width = 94;
    const height = 32;
    const cellWidth = width / (level.map[0]?.length || 1);
    const cellHeight = height / level.map.length;
    preview.fillStyle(palette.sky, 0.25).fillRect(x, y, width, height);
    for (const [row, line] of level.map.entries()) {
      for (let column = 0; column < line.length; column++) {
        const tile = line[column];
        if (tile === '.') continue;
        preview.fillStyle(tile === '^' || tile === 'B' ? UI.rose : palette.accent);
        const left = Math.floor(column * cellWidth);
        const right = Math.floor((column + 1) * cellWidth);
        const top = Math.floor(row * cellHeight);
        const bottom = Math.floor((row + 1) * cellHeight);
        preview.fillRect(x + left, y + top, right - left, bottom - top);
      }
    }
    return preview;
  }

  private addCard(
    column: number,
    row: number,
    y: number,
    card: Omit<Card, 'frame' | 'row'>,
    contents: Phaser.GameObjects.GameObject[],
  ): void {
    const x = MARGIN + CARD_WIDTH / 2 + column * (CARD_WIDTH + CARD_GAP);
    const frame = this.add.graphics();
    const cut = this.add.graphics();
    cut
      .lineStyle(2, card.accent)
      .lineBetween(
        -CARD_WIDTH / 2 + 1,
        -CARD_HEIGHT / 2 + 1,
        -CARD_WIDTH / 2 + 42,
        -CARD_HEIGHT / 2 + 1,
      );
    const container = this.add.container(x, y, [frame, cut, ...contents]);
    container.setSize(CARD_WIDTH, CARD_HEIGHT);
    container.setInteractive({ useHandCursor: true });

    const index = this.cards.length;
    let pressed = false;
    container.on('pointerover', () => this.select(index));
    container.on('pointerout', () => {
      pressed = false;
    });
    container.on('pointerdown', () => {
      pressed = true;
    });
    container.on('pointerup', () => {
      if (!pressed) return;
      pressed = false;
      this.select(index);
      this.activateSelected();
    });

    this.cards.push({ ...card, row, frame });
  }

  private bindKeys(campaign: LevelDef[]): void {
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-LEFT', () => this.move(-1));
    keyboard?.on('keydown-A', () => this.move(-1));
    keyboard?.on('keydown-RIGHT', () => this.move(1));
    keyboard?.on('keydown-D', () => this.move(1));
    keyboard?.on('keydown-UP', () => this.switchRow(-1));
    keyboard?.on('keydown-W', () => this.switchRow(-1));
    keyboard?.on('keydown-DOWN', () => this.switchRow(1));
    keyboard?.on('keydown-S', () => this.switchRow(1));

    for (const key of ['ENTER', 'SPACE', 'Z']) {
      keyboard?.on(`keydown-${key}`, (event: KeyboardEvent) => {
        if (!event.repeat) this.activateSelected();
      });
    }
    keyboard?.on('keydown-G', (event: KeyboardEvent) => {
      if (!event.repeat) void this.launchAiSector();
    });
    keyboard?.on('keydown-M', (event: KeyboardEvent) => {
      if (!event.repeat) {
        const muted = sfx.toggleMute();
        this.detail.setText(muted ? 'Audio muted' : 'Audio enabled').setColor(UI.text);
      }
    });

    // Required judge shortcut.
    keyboard?.on('keydown-U', (event: KeyboardEvent) => {
      if (event.repeat) return;
      save.unlockAll(campaign.map((level) => level.id));
      sfx.play('checkpoint');
      this.scene.restart();
    });
    keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));

    keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match || event.repeat) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.activateSelected();
      }
    });
  }

  private select(index: number): void {
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      drawPanel(card.frame.clear(), -CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, {
        fill: active ? UI.raised : card.locked ? 0x0c1728 : UI.panel,
        stroke: active ? UI.gold : card.level ? UI.line : card.accent,
        border: active ? 2 : 1,
      });
    });
    const card = this.cards[this.selected];
    this.detail.setColor(card.locked ? UI.muted : UI.text);
    fitLabel(this.detail, card.detail, GAME.WIDTH - 2 * MARGIN - 26);
  }

  private move(delta: number): void {
    sfx.play('select');
    this.select(this.selected + delta);
  }

  private switchRow(delta: number): void {
    const current = this.cards[this.selected];
    const column = this.cards.filter((card) => card.row === current.row).indexOf(current);
    const row = this.cards.filter((card) => card.row === current.row + delta);
    const next = row[Math.min(column, row.length - 1)];
    if (next) {
      sfx.play('select');
      this.select(this.cards.indexOf(next));
    }
  }

  private activateSelected(): void {
    const card = this.cards[this.selected];
    if (!card.level) {
      void this.launchAiSector();
    } else if (card.locked) {
      this.detail.setColor(hex(UI.gold));
    } else {
      sfx.play('select');
      this.startLevel(card.level);
    }
  }

  private startLevel(level: LevelDef): void {
    gameState.startRun(level.id);
    this.scene.start(SCENES.GAME, { levelId: level.id });
  }

  private async launchAiSector(): Promise<void> {
    if (this.generation) return;
    const index = this.cards.findIndex((card) => !card.level);
    const card = this.cards[index];
    const request = Symbol();
    this.generation = request;
    sfx.play('select');

    card.status?.setText('Generating…').setColor(hex(UI.gold));
    card.detail = 'Generating the Infinite Sector…';
    this.select(index);

    try {
      const { level } = await generateAiSector();
      if (this.generation !== request || !this.scene.isActive()) return;

      registerLevel(level);
      this.startLevel(level);
    } catch {
      if (this.generation !== request || !this.scene.isActive()) return;

      card.status?.setText('Try again').setColor(hex(UI.rose));
      card.detail = 'Could not generate a sector. Select Infinite Sector to retry.';
      if (this.selected === index) this.select(index);
    } finally {
      if (this.generation === request) this.generation = undefined;
    }
  }
}
