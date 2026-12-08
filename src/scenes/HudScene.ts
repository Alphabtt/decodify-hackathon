import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { sfx } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import type { GameScene } from '@/scenes/GameScene';
import { gameState } from '@/systems/GameState';
import { Button } from '@/ui/Button';
import { fitLabel, hex, prefersReducedMotion, UI, usesTouch } from '@/ui/presentation';
import { TouchControls } from '@/ui/TouchControls';
import { formatTime } from '@/utils/rank';

const HEART = [
  { x: 0, y: 3 },
  { x: 3, y: 0 },
  { x: 6, y: 0 },
  { x: 8, y: 3 },
  { x: 10, y: 0 },
  { x: 13, y: 0 },
  { x: 16, y: 3 },
  { x: 16, y: 7 },
  { x: 8, y: 15 },
  { x: 0, y: 7 },
];

export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private fragmentsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private dashText!: Phaser.GameObjects.Text;
  private dashPlate!: Phaser.GameObjects.Rectangle;
  private lives!: Phaser.GameObjects.Graphics;
  private muteButton?: Button;
  private muted?: boolean;
  private touch?: TouchControls;
  private toast!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string; hint?: string }): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(levelId);
    const touch = usesTouch();
    this.muted = undefined;
    this.toastTimer = undefined;

    this.add.rectangle(0, 0, GAME.WIDTH, 61, UI.ink, 0.96).setOrigin(0);
    const rule = this.add.graphics().lineStyle(2, resolveTheme(level?.theme).accent);
    rule.lineBetween(0, 60, GAME.WIDTH, 60);
    rule.lineStyle(1, UI.line);
    for (const x of [86, 167, 320, 607]) rule.lineBetween(x, 13, x, 48);

    this.add.image(26, 31, TEX.coin).setScale(1.05);
    this.coinsText = this.telemetry(43, 30, '', hex(UI.gold), 17).setOrigin(0, 0.5);
    this.add.image(107, 31, TEX.fragment).setScale(1.05);
    this.fragmentsText = this.telemetry(123, 30, '', hex(UI.mint), 16).setOrigin(0, 0.5);
    this.add
      .text(185, 13, 'Score', { fontFamily: GAME.FONT, fontSize: '13px', color: UI.muted })
      .setOrigin(0, 0.5);
    this.scoreText = this.telemetry(185, 36, '', UI.text, 18).setOrigin(0, 0.5);

    const source =
      level?.source === 'ai' ? ' · AI' : level?.source === 'procedural' ? ' · Offline' : '';
    const title = this.add
      .text(464, 17, '', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: UI.text,
      })
      .setOrigin(0.5);
    fitLabel(title, `${level?.name ?? levelId}${source}`, 264);
    this.timerText = this.telemetry(464, 41, '0:00.00', UI.muted, 15);

    const dashX = touch ? 725 : 679;
    this.dashPlate = this.add.rectangle(dashX, 31, 125, 30, UI.raised);
    this.dashText = this.add
      .text(dashX, 30, '', { fontFamily: GAME.FONT, fontSize: '15px', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.setDash(true);

    this.lives = this.add.graphics({ x: touch ? 864 : 751, y: 23 });
    this.refreshLives();

    const pause = () => (this.scene.get(SCENES.GAME) as GameScene).pauseGame();
    const mute = () => {
      sfx.toggleMute();
      this.refreshMute();
    };
    if (touch && this.game.canvas.parentElement) {
      this.touch = new TouchControls(this.game.canvas.parentElement, {
        onPause: pause,
        onMute: mute,
      });
    } else {
      this.muteButton = new Button(this, 856, 30, '', {
        width: 83,
        height: 38,
        fontSize: 15,
        onClick: mute,
      });
      new Button(this, 929, 30, 'Pause', {
        width: 58,
        height: 38,
        fontSize: 15,
        onClick: pause,
      });
    }
    this.refreshMute();
    this.refreshStats();

    const oracle = this.add
      .text(14, 74, '', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        color: UI.muted,
        backgroundColor: '#080f1eea',
        padding: { x: 8, y: 4 },
      })
      .setAlpha(0);
    this.toast = this.add
      .text(GAME.WIDTH / 2, 84, '', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: UI.text,
        backgroundColor: '#080f1ef2',
        padding: { x: 15, y: 8 },
        align: 'center',
        wordWrap: { width: 612, useAdvancedWrap: true },
        maxLines: 2,
      })
      .setOrigin(0.5, 0)
      .setAlpha(0);

    let oracleTimer: Phaser.Time.TimerEvent | undefined;
    const unsubscribe = [
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('fragments:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshLives()),
      bus.on('player:dashed', ({ ready }) => this.setDash(ready)),
      bus.on('ai:status', ({ online }) => {
        oracleTimer?.remove();
        oracle.setText(online ? 'ORACLE live' : 'ORACLE offline').setAlpha(1);
        oracleTimer = this.time.delayedCall(3200, () => oracle.setAlpha(0));
      }),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    ];

    const hint = data.hint;
    if (hint) {
      this.time.delayedCall(360, () => {
        if (!this.toastTimer) this.showToast(hint);
      });
    }

    const onPause = () => this.touch?.setVisible(false);
    const onResume = () => this.touch?.setVisible(true);
    this.events.on(Phaser.Scenes.Events.PAUSE, onPause);
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe.forEach((off) => off());
      this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      this.touch?.destroy();
      this.touch = undefined;
      this.muteButton = undefined;
    });
  }

  override update(): void {
    this.timerText.setText(formatTime(gameState.levelTimeMs));
    this.refreshMute();
  }

  private telemetry(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
  ): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, text, { fontFamily: GAME.MONO, fontSize: `${size}px`, color })
      .setOrigin(0.5);
  }

  private refreshStats(): void {
    this.coinsText.setText(String(gameState.coins));
    this.fragmentsText.setText(`${gameState.fragments}/${gameState.fragmentsTotal}`);
    this.scoreText.setText(String(gameState.score));
  }

  private refreshLives(): void {
    this.lives.clear();
    for (let index = 0; index < 3; index++) {
      const filled = index < gameState.lives;
      const shape = HEART.map(({ x, y }) => ({ x: x + 20 * index, y }));
      this.lives.fillStyle(filled ? UI.rose : UI.ink).fillPoints(shape, true);
      this.lives.lineStyle(1, filled ? UI.rose : 0x8c7798).strokePoints(shape, true);
    }
  }

  private setDash(ready: boolean): void {
    this.dashPlate.setStrokeStyle(1, ready ? UI.cyan : UI.line);
    this.dashText
      .setText(ready ? 'Dash ready' : 'Dash recharging')
      .setColor(ready ? hex(UI.cyan) : UI.muted);
  }

  private refreshMute(): void {
    const muted = sfx.isMuted;
    if (this.muted === muted) return;
    this.muted = muted;
    this.muteButton?.setLabel(muted ? 'Audio off' : 'Audio on');
    this.touch?.setMuted(muted);
  }

  private showToast(text: string): void {
    this.toastTimer?.remove();
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(1);
    this.toastTimer = this.time.delayedCall(4300, () => {
      this.toastTimer = undefined;
      if (prefersReducedMotion()) {
        this.toast.setAlpha(0);
      } else {
        this.tweens.add({ targets: this.toast, alpha: 0, duration: 260 });
      }
    });
  }
}
