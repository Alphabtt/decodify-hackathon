import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

/**
 * Multi-layer parallax backdrop.
 *
 * Themes with `backdrop: 'digital'` draw a cybernetic circuit horizon, glowing
 * data towers. Organic themes use stepped hills and clouds with a softer
 * horizon so the platforms and collectibles hold the foreground.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  if (theme.backdrop === 'digital') {
    createDigitalBackdrop(scene, theme, widthPx);
    return;
  }

  const haze = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 3);
  for (let y = 0; y < GAME.HEIGHT; y += 6) {
    const opacity = Math.pow(y / GAME.HEIGHT, 1.6) * 0.47;
    haze.fillStyle(theme.cloud, opacity).fillRect(0, y, GAME.WIDTH, 6);
  }

  const daylight = theme.sky >= 0x444466;
  // Stars on dark organic skies (cave / dusk).
  if (!daylight) {
    const stars = scene.add
      .graphics()
      .setScrollFactor(0.05)
      .setDepth(DEPTH.hills - 2);
    const rand = seededRandom(42);
    for (let i = 0; i < 65; i++) {
      const sx = rand() * (widthPx * 0.08 + GAME.WIDTH);
      const sy = 20 + rand() * (GAME.HEIGHT * 0.55);
      stars.fillStyle(0xffffff, 0.25 + rand() * 0.55);
      stars.fillRect(sx, sy, rand() > 0.7 ? 2 : 1, rand() > 0.7 ? 2 : 1);
    }
  }

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  const light = daylight ? 0xfff2c9 : 0xf1d8ff;
  sun.fillStyle(light, daylight ? 0.15 : 0.08).fillCircle(768, 143, 68);
  sun.fillStyle(light, daylight ? 0.76 : 0.34).fillCircle(768, 143, 41);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  drawRidge(far, farWidth + 140, 389, 62, 0, theme.hillFar, 0.63);

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  drawRidge(near, nearWidth + 140, 478, 38, 88, theme.hillNear, 0.8);
  drawRidge(near, nearWidth + 140, 531, 21, 221, theme.hillNear, 0.9);

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  const rand = seededRandom(53);
  for (let x = -34; x < cloudWidth + 140; x += 224) {
    const y = 116 + Math.round(rand() * 120);
    const w = 75 + Math.round(rand() * 64);
    clouds.fillStyle(theme.cloud, daylight ? 0.47 : 0.23);
    clouds.fillRect(x, y + 15, w, 5);
    clouds.fillRect(x + 10, y + 10, w - 8, 5);
    clouds.fillRect(x + 25, y + 5, w - 36, 5);
    clouds.fillRect(x + 44, y, w - 66, 5);
    clouds.fillStyle(theme.cloud, daylight ? 0.23 : 0.1).fillRect(x + 14, y + 20, w - 28, 4);
  }
}

function drawRidge(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  base: number,
  height: number,
  phase: number,
  color: number,
  alpha: number,
): void {
  const points: Array<{ x: number; y: number }> = [{ x: -24, y: GAME.HEIGHT }];
  for (let x = -24; x < width; x += 12) {
    const wave = Math.cos((x + phase) / 125) * 0.6 + Math.sin((x + phase) / 53) * 0.4;
    const y = Math.min(GAME.HEIGHT, Math.round((base - height * wave) / 4) * 4);
    points.push({ x, y }, { x: x + 12, y });
  }
  points.push({ x: points[points.length - 1].x, y: GAME.HEIGHT });
  graphics.fillStyle(color, alpha).fillPoints(points, true);
}

function createDigitalBackdrop(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const rand = seededRandom(1337);

  // Subtle perspective grid pinned behind the towers.
  const grid = scene.add
    .graphics()
    .setScrollFactor(0.06)
    .setDepth(DEPTH.hills - 2);
  grid.lineStyle(1, theme.accent, 0.09);
  const gridW = widthPx * 0.1 + GAME.WIDTH + 160;
  for (let x = 0; x < gridW; x += 48) {
    grid.lineBetween(x, 0, x, GAME.HEIGHT);
  }
  for (let y = 0; y < GAME.HEIGHT; y += 48) {
    grid.lineBetween(0, y, gridW, y);
  }

  // Glowing digital core orb.
  const orb = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  orb.fillStyle(theme.accent, 0.08);
  orb.fillCircle(GAME.WIDTH - 150, 118, 96);
  orb.fillStyle(theme.accent, 0.12);
  orb.fillCircle(GAME.WIDTH - 150, 118, 56);
  orb.lineStyle(2, theme.accent, 0.32);
  orb.strokeCircle(GAME.WIDTH - 150, 118, 66);

  // Far server-monolith skyline.
  const farW = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  for (let x = -20; x < farW + 160; x += 72) {
    const h = 110 + Math.floor(rand() * 170);
    const w = 44 + Math.floor(rand() * 24);
    const top = GAME.HEIGHT - h;
    far.fillStyle(theme.hillFar, 0.95);
    far.fillRect(x, top, w, h);
    far.fillStyle(theme.accent, 0.16);
    far.fillRect(x, top, w, 2);
    for (let wy = top + 14; wy < GAME.HEIGHT - 24; wy += 16) {
      if (rand() > 0.45) {
        far.fillStyle(theme.accent, 0.19);
        far.fillRect(x + 8, wy, w - 16, 4);
      }
    }
  }

  // Near circuit silhouettes.
  const nearW = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  for (let x = 20; x < nearW + 200; x += 120) {
    const h = 68 + Math.floor(rand() * 110);
    const w = 64 + Math.floor(rand() * 44);
    const top = GAME.HEIGHT - h;
    near.fillStyle(theme.hillNear, 0.72);
    near.fillRect(x, top, w, h);
    near.lineStyle(1, theme.accent, 0.21);
    near.strokeRect(x + 0.5, top + 0.5, w - 1, h);
  }

  // Floating data packets / pixel clouds.
  const packetsW = widthPx * 0.14 + GAME.WIDTH;
  const packets = scene.add.graphics().setScrollFactor(0.14).setDepth(DEPTH.clouds);
  for (let i = 0; i < 48; i++) {
    const px = rand() * packetsW;
    const py = 36 + rand() * 220;
    const pw = 6 + Math.floor(rand() * 28);
    packets.fillStyle(theme.cloud, 0.16 + rand() * 0.22);
    packets.fillRect(px, py, pw, 3);
  }
}
