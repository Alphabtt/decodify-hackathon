import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { drawPanel, hex, UI } from '@/ui/presentation';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  primary?: boolean;
  onClick: () => void;
}

/** Canvas menu button with separate pointer and keyboard focus states. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private labelText: Phaser.GameObjects.Text;
  private primary: boolean;
  private selected = false;
  private hovered = false;
  private pressed = false;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 240;
    const height = options.height ?? 48;
    this.primary = options.primary ?? false;
    this.bg = scene.add.graphics();

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: `${options.fontSize ?? 19}px`,
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: width - 16, useAdvancedWrap: true },
      })
      .setOrigin(0.5);

    this.add([this.bg, this.labelText]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', () => {
      this.hovered = true;
      this.draw();
    });
    this.on('pointerout', () => {
      this.hovered = false;
      this.pressed = false;
      this.draw();
    });
    this.on(
      'pointerdown',
      (
        _pointer: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData,
      ) => {
        event.stopPropagation();
        this.pressed = true;
        this.draw();
      },
    );
    this.on('pointerup', () => {
      const activate = this.pressed;
      this.pressed = false;
      this.draw();
      if (activate) options.onClick();
    });

    scene.add.existing(this);
    this.draw();
  }

  setSelected(selected: boolean): void {
    this.selected = selected;
    this.draw();
  }

  setLabel(label: string): void {
    this.labelText.setText(label);
  }

  private draw(): void {
    let fill: number = this.primary ? UI.mint : UI.panel;
    if (this.hovered) fill = this.primary ? 0xafffe7 : UI.raised;
    if (this.pressed) fill = this.primary ? 0x58c9ae : UI.ink;

    const outline = this.selected ? UI.gold : this.hovered || this.primary ? UI.cyan : UI.line;
    this.bg.clear();
    drawPanel(this.bg, -this.width / 2, -this.height / 2, this.width, this.height, {
      fill,
      stroke: outline,
      border: this.selected ? 3 : 1,
      cut: 9,
    });
    this.labelText.setColor(this.primary ? hex(UI.ink) : UI.text);
  }
}
