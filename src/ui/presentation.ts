import type Phaser from 'phaser';
import type { Rank } from '@/types';

export const UI = {
  ink: 0x080f1e,
  panel: 0x0e1a2d,
  raised: 0x172a42,
  line: 0x34516d,
  cyan: 0x38e1ff,
  mint: 0x7ef2d0,
  gold: 0xffd166,
  rose: 0xff8ba5,
  text: '#eff8ff',
  muted: '#aec4da',
} as const;

export const RANK_COLORS: Record<Rank, string> = {
  S: hex(UI.gold),
  A: hex(UI.mint),
  B: hex(UI.cyan),
  C: UI.muted,
};

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** Draw the cut corner shared by the game's menu surfaces. */
export function drawPanel(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  {
    fill = UI.panel,
    stroke = UI.line,
    border = 1,
    cut = 10,
  }: {
    fill?: number;
    stroke?: number;
    border?: number;
    cut?: number;
  } = {},
): void {
  const outline = [
    { x, y },
    { x: x + width - cut, y },
    { x: x + width, y: y + cut },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
  graphics.fillStyle(fill).fillPoints(outline, true);
  graphics.lineStyle(border, stroke).strokePoints(outline, true);
}

export function fitLabel(
  label: Phaser.GameObjects.Text,
  value: string,
  width: number,
): Phaser.GameObjects.Text {
  const normalized = value.trim().replace(/\s+/g, ' ');
  let visible = normalized.slice(0, 100);
  label.setText(visible === normalized ? visible : `${visible}…`);
  while (label.width > width && visible.length > 0) {
    visible = visible.slice(0, -1);
    label.setText(`${visible.trimEnd()}…`);
  }
  return label;
}

export function usesTouch(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
