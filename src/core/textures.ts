import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  spark: 'spark',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  tileCircuitTop: 'tile-circuit-top',
  tileCircuitFill: 'tile-circuit-fill',
  tileCorruptTop: 'tile-corrupt-top',
  tileCorruptFill: 'tile-corrupt-fill',
  breakable: 'breakable',
  fragment: 'fragment',
  checkpoint: 'checkpoint',
  bug: 'bug',
  sentry: 'sentry',
  packet: 'packet',
  oracle: 'oracle',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  // A "data bit": a golden hex chip with a lit core.
  ctx.clearRect(0, 0, 24, 24);
  const hex = (r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = 12 + Math.cos(a) * r;
      const py = 12 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  hex(10.5);
  ctx.fillStyle = '#b8790a';
  ctx.fill();
  hex(8.5);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  hex(5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.fillRect(10, 9, 4, 6);
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 10, 2, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(7, 6, 2, 2);
}

function drawGoal(ctx: Ctx): void {
  // The exit portal: a glowing gate, bottom-anchored, 32x96.
  ctx.clearRect(0, 0, 32, 96);
  const glow = ctx.createLinearGradient(0, 18, 0, 96);
  glow.addColorStop(0, 'rgba(126, 242, 208, 0.15)');
  glow.addColorStop(1, 'rgba(56, 225, 255, 0.65)');
  ctx.fillStyle = glow;
  rounded(ctx, 5, 18, 22, 78, 10);
  ctx.fill();
  ctx.strokeStyle = '#7ef2d0';
  ctx.lineWidth = 3;
  rounded(ctx, 4.5, 17.5, 23, 79, 10);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1;
  for (let y = 30; y < 92; y += 9) {
    ctx.beginPath();
    ctx.moveTo(9, y);
    ctx.lineTo(23, y - 3);
    ctx.stroke();
  }
  // beacon
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(16, 2);
  ctx.lineTo(22, 9);
  ctx.lineTo(16, 16);
  ctx.lineTo(10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.fillRect(15, 6, 2, 5);
  // base plate
  ctx.fillStyle = '#1b2a3a';
  ctx.fillRect(2, 92, 28, 4);
  ctx.fillStyle = '#38e1ff';
  ctx.fillRect(2, 92, 28, 1);
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawHero(ctx: Ctx): void {
  // BIT: a small debugger program with a visor and a data-cable scarf.
  const ink = '#06121f';
  const body = '#38e1ff';
  const bodyDark = '#1590b8';
  const scarf = '#ff3d81';
  const shoe = '#1b2233';
  const visor = '#0b1a2b';
  const eye = '#c8fdff';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      // jump: feet tucked
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      // fall: feet spread
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    // shoes
    ctx.fillStyle = shoe;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // body
    ctx.fillStyle = body;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.fill();
    ctx.fillStyle = bodyDark;
    rounded(ctx, ox + 8, 21 + bob, 16, 6, 5);
    ctx.fill();

    // antenna
    ctx.fillStyle = bodyDark;
    ctx.fillRect(ox + 15, 3 + bob, 2, 5);
    ctx.fillStyle = hurt ? scarf : '#ffd166';
    ctx.fillRect(ox + 14, 1 + bob, 4, 3);

    // scarf
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 8, 18 + bob, 16, 4, 2);
    ctx.fill();
    ctx.fillRect(ox + 21, 20 + bob, 6, 3);

    // visor + pixel eyes
    ctx.fillStyle = visor;
    rounded(ctx, ox + 10, 10 + bob, 14, 7, 3);
    ctx.fill();

    if (hurt) {
      ctx.strokeStyle = scarf;
      ctx.lineWidth = 1.4;
      [14, 20].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.6, 11.5 + bob);
        ctx.lineTo(ox + x + 1.6, 15.5 + bob);
        ctx.moveTo(ox + x + 1.6, 11.5 + bob);
        ctx.lineTo(ox + x - 1.6, 15.5 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = eye;
      ctx.fillRect(ox + 13, 12 + bob, 3, 3);
      ctx.fillRect(ox + 19, 12 + bob, 3, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(ox + 13, 12 + bob, 1, 1);
      ctx.fillRect(ox + 19, 12 + bob, 1, 1);
    }

    // arms
    ctx.fillStyle = body;
    if (index === 5) {
      rounded(ctx, ox + 5, 10 + bob, 4, 8, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 4, 7, 2);
      ctx.fill();
    }

    // outline
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------ digital art */

function drawCircuit(ctx: Ctx, top: boolean, seed: number): void {
  ctx.fillStyle = '#0f1838';
  ctx.fillRect(0, 0, 32, 32);
  const rand = seededRandom(seed);
  ctx.strokeStyle = '#1e3570';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const y = 8 + Math.floor(rand() * 20) + 0.5;
    const x = Math.floor(rand() * 16);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10, y);
    ctx.lineTo(x + 14, y - 4);
    ctx.lineTo(32, y - 4);
    ctx.stroke();
    ctx.fillStyle = '#2f58b0';
    ctx.fillRect(x - 1, y - 1.5, 3, 3);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.strokeRect(0.5, 0.5, 31, 31);
  if (top) {
    ctx.fillStyle = '#38e1ff';
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillStyle = 'rgba(56, 225, 255, 0.35)';
    ctx.fillRect(0, 3, 32, 3);
    ctx.fillStyle = '#c8fdff';
    ctx.fillRect(4, 0, 6, 1);
  }
}

function drawCorrupt(ctx: Ctx, top: boolean, seed: number): void {
  ctx.fillStyle = '#240b2a';
  ctx.fillRect(0, 0, 32, 32);
  const rand = seededRandom(seed);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = rand() > 0.8 ? 'rgba(56, 225, 255, 0.5)' : 'rgba(255, 61, 129, 0.28)';
    ctx.fillRect(
      Math.floor(rand() * 26),
      6 + Math.floor(rand() * 24),
      2 + Math.floor(rand() * 8),
      2,
    );
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.strokeRect(0.5, 0.5, 31, 31);
  if (top) {
    ctx.fillStyle = '#ff3d81';
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillStyle = 'rgba(255, 61, 129, 0.35)';
    ctx.fillRect(0, 3, 32, 3);
    ctx.fillStyle = '#38e1ff';
    ctx.fillRect(20, 1, 5, 1);
  }
}

function drawBreakable(ctx: Ctx): void {
  // A cracked magenta data-block: solid masonry wall that shatters on Data Dash (>>).
  ctx.fillStyle = '#280b33';
  ctx.fillRect(0, 0, 32, 32);

  // Main block body + bevel so it reads as a solid wall block, not a hazard.
  ctx.fillStyle = '#6b227a';
  ctx.fillRect(1, 1, 30, 30);
  ctx.fillStyle = '#9b3fb0';
  ctx.fillRect(2, 2, 28, 2);
  ctx.fillStyle = '#863399';
  ctx.fillRect(2, 2, 2, 28);
  ctx.fillStyle = '#3f114a';
  ctx.fillRect(2, 28, 28, 2);
  ctx.fillStyle = '#4b1657';
  ctx.fillRect(28, 2, 2, 28);

  // Subtle brick mortar lines.
  ctx.fillStyle = 'rgba(30, 8, 40, 0.55)';
  ctx.fillRect(2, 10, 28, 1);
  ctx.fillRect(2, 21, 28, 1);
  ctx.fillRect(15, 2, 1, 9);
  ctx.fillRect(8, 11, 1, 10);
  ctx.fillRect(23, 11, 1, 10);
  ctx.fillRect(16, 22, 1, 7);

  // Corner hairline cracks so it reads as fragile/breakable rather than spiky.
  const crack = (pts: [number, number][]) => {
    ctx.strokeStyle = '#200729';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 120, 175, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x + 1, y) : ctx.lineTo(x + 1, y)));
    ctx.stroke();
  };
  crack([
    [5, 3],
    [7, 6],
    [5, 9],
  ]);
  crack([
    [26, 3],
    [24, 7],
  ]);
  crack([
    [6, 28],
    [8, 24],
  ]);
  crack([
    [26, 28],
    [24, 25],
    [26, 22],
  ]);

  // Recessed center badge with bold cyan dash chevrons (>>).
  ctx.fillStyle = 'rgba(11, 26, 43, 0.78)';
  rounded(ctx, 5, 8, 22, 16, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 61, 129, 0.65)';
  ctx.lineWidth = 1;
  rounded(ctx, 5.5, 8.5, 21, 15, 3);
  ctx.stroke();

  [8, 16].forEach((x) => {
    ctx.fillStyle = '#38e1ff';
    ctx.beginPath();
    ctx.moveTo(x, 11);
    ctx.lineTo(x + 3, 11);
    ctx.lineTo(x + 7, 16);
    ctx.lineTo(x + 3, 21);
    ctx.lineTo(x, 21);
    ctx.lineTo(x + 4, 16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d8feff';
    ctx.fillRect(x + 1, 12, 2, 1);
    ctx.fillRect(x + 4, 15, 2, 2);
  });

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawFragment(ctx: Ctx): void {
  ctx.clearRect(0, 0, 20, 20);
  ctx.fillStyle = '#ff3d81';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(19, 10);
  ctx.lineTo(10, 20);
  ctx.lineTo(1, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#38e1ff';
  ctx.beginPath();
  ctx.moveTo(10, 4);
  ctx.lineTo(15, 10);
  ctx.lineTo(10, 16);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(9, 7, 2, 6);
}

function drawCheckpoint(ctx: Ctx): void {
  // Two 32x64 frames: 0 = idle, 1 = activated.
  ctx.clearRect(0, 0, 64, 64);
  [0, 1].forEach((frame) => {
    const ox = frame * 32;
    const on = frame === 1;
    ctx.fillStyle = '#2b3442';
    ctx.fillRect(ox + 14, 26, 4, 36);
    ctx.fillStyle = '#1b2233';
    ctx.fillRect(ox + 8, 60, 16, 4);
    ctx.fillStyle = '#3a465a';
    rounded(ctx, ox + 4, 6, 24, 22, 4);
    ctx.fill();
    ctx.fillStyle = on ? '#7ef2d0' : '#4a2633';
    ctx.fillRect(ox + 7, 9, 18, 15);
    ctx.fillStyle = on ? '#0d3b30' : '#ff5470';
    if (on) {
      ctx.fillRect(ox + 10, 16, 3, 3);
      ctx.fillRect(ox + 13, 19, 3, 3);
      ctx.fillRect(ox + 16, 16, 3, 3);
      ctx.fillRect(ox + 19, 13, 3, 3);
    } else {
      ctx.fillRect(ox + 11, 12, 2, 2);
      ctx.fillRect(ox + 19, 12, 2, 2);
      ctx.fillRect(ox + 11, 19, 10, 2);
    }
    ctx.fillStyle = on ? '#ffd166' : '#5b6578';
    ctx.fillRect(ox + 14, 2, 4, 4);
  });
}

function drawBug(ctx: Ctx): void {
  // Glitch Bug: two 32x32 wing frames.
  ctx.clearRect(0, 0, 64, 32);
  [0, 1].forEach((frame) => {
    const ox = frame * 32;
    const up = frame === 0;
    ctx.fillStyle = 'rgba(255, 209, 220, 0.85)';
    ctx.beginPath();
    ctx.ellipse(ox + 10, up ? 9 : 15, 7, up ? 5 : 3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(ox + 22, up ? 9 : 15, 7, up ? 5 : 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5470';
    rounded(ctx, ox + 8, 12, 16, 13, 6);
    ctx.fill();
    ctx.fillStyle = '#b3123f';
    ctx.fillRect(ox + 10, 21, 12, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 11, 15, 4, 4);
    ctx.fillRect(ox + 18, 15, 4, 4);
    ctx.fillStyle = '#06121f';
    ctx.fillRect(ox + 12, 16, 2, 2);
    ctx.fillRect(ox + 19, 16, 2, 2);
    ctx.fillStyle = '#38e1ff';
    ctx.fillRect(ox + 8, 26, 2, 2);
    ctx.fillRect(ox + 22, 27, 2, 2);
  });
}

function drawSentry(ctx: Ctx): void {
  // Firewall Sentry, facing left by default.
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#1b2233';
  ctx.fillRect(4, 26, 24, 6);
  ctx.fillStyle = '#3a465a';
  rounded(ctx, 6, 10, 20, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#ff8a3d';
  rounded(ctx, 8, 12, 16, 9, 4);
  ctx.fill();
  ctx.fillStyle = '#2b3442';
  ctx.fillRect(0, 15, 9, 5);
  ctx.fillStyle = '#ff5470';
  ctx.fillRect(0, 16, 2, 3);
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(12, 14, 4, 4);
  ctx.fillStyle = '#06121f';
  ctx.fillRect(12, 15, 2, 2);
}

function drawPacket(ctx: Ctx): void {
  ctx.clearRect(0, 0, 12, 12);
  ctx.fillStyle = '#ff5470';
  rounded(ctx, 0, 0, 12, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(3, 3, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(4, 4, 2, 2);
}

function drawOracle(ctx: Ctx): void {
  // ORACLE: an old terminal that still remembers the source code.
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c9d1d9';
  rounded(ctx, 3, 3, 26, 20, 3);
  ctx.fill();
  ctx.fillStyle = '#0b1a14';
  ctx.fillRect(6, 6, 20, 14);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(8, 8, 10, 2);
  ctx.fillRect(8, 12, 14, 2);
  ctx.fillRect(8, 16, 6, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(16, 16, 3, 2);
  ctx.fillStyle = '#8b96a5';
  ctx.fillRect(13, 23, 6, 4);
  ctx.fillStyle = '#5b6578';
  rounded(ctx, 6, 27, 20, 5, 2);
  ctx.fill();
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });
  makeCanvas(scene, TEX.spark, 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
  });

  makeCanvas(scene, TEX.tileCircuitTop, 32, 32, (ctx) => drawCircuit(ctx, true, 11));
  makeCanvas(scene, TEX.tileCircuitFill, 32, 32, (ctx) => drawCircuit(ctx, false, 23));
  makeCanvas(scene, TEX.tileCorruptTop, 32, 32, (ctx) => drawCorrupt(ctx, true, 5));
  makeCanvas(scene, TEX.tileCorruptFill, 32, 32, (ctx) => drawCorrupt(ctx, false, 17));
  makeCanvas(scene, TEX.breakable, 32, 32, drawBreakable);
  makeCanvas(scene, TEX.fragment, 20, 20, drawFragment);
  makeCanvas(scene, TEX.checkpoint, 64, 64, drawCheckpoint);
  makeCanvas(scene, TEX.bug, 64, 32, drawBug);
  makeCanvas(scene, TEX.sentry, 32, 32, drawSentry);
  makeCanvas(scene, TEX.packet, 12, 12, drawPacket);
  makeCanvas(scene, TEX.oracle, 32, 32, drawOracle);

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
  addStripFrames(scene, TEX.bug, 2, 32);
  addStripFrames(scene, TEX.checkpoint, 2, 32, 64);
}

function addStripFrames(
  scene: Phaser.Scene,
  key: string,
  count: number,
  size: number,
  height = size,
): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, height);
  }
}
