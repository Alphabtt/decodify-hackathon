import type { Rank } from '@/types';

/** Inputs to the end-of-level grade. Phaser-free so it can be unit tested. */
export interface RankInput {
  timeMs: number;
  parSeconds: number;
  deaths: number;
  fragments: number;
  fragmentsTotal: number;
}

/**
 * Grade a cleared level.
 *
 *  - beat par time ............ +2  (within 1.5× par: +1)
 *  - every cipher fragment .... +1
 *  - no deaths ................ +1
 *
 * 4 = S, 3 = A, 2 = B, anything else = C.
 */
export function computeRank(input: RankInput): Rank {
  let points = 0;
  const seconds = input.timeMs / 1000;
  if (seconds <= input.parSeconds) points += 2;
  else if (seconds <= input.parSeconds * 1.5) points += 1;
  if (input.fragmentsTotal === 0 || input.fragments >= input.fragmentsTotal) points += 1;
  if (input.deaths === 0) points += 1;

  if (points >= 4) return 'S';
  if (points === 3) return 'A';
  if (points === 2) return 'B';
  return 'C';
}

const RANK_ORDER: Rank[] = ['C', 'B', 'A', 'S'];

/** The better of two ranks (undefined counts as no rank). */
export function bestRank(a: Rank | undefined, b: Rank | undefined): Rank | undefined {
  if (!a) return b;
  if (!b) return a;
  return RANK_ORDER.indexOf(a) >= RANK_ORDER.indexOf(b) ? a : b;
}

/** Default par time for a level: roughly half a second per column, plus slack. */
export function defaultParSeconds(widthTiles: number): number {
  return Math.round(widthTiles * 0.45 + 10);
}

/** 83450 -> "1:23.45" */
export function formatTime(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(safe / 60000);
  const seconds = Math.floor((safe % 60000) / 1000);
  const hundredths = Math.floor((safe % 1000) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
