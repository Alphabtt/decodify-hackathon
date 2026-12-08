import { describe, expect, it } from 'vitest';
import { bestRank, computeRank, defaultParSeconds, formatTime } from '@/utils/rank';

describe('computeRank', () => {
  it('awards S when beating par, collecting all fragments, with 0 deaths', () => {
    expect(
      computeRank({
        timeMs: 25_000,
        parSeconds: 30,
        deaths: 0,
        fragments: 3,
        fragmentsTotal: 3,
      }),
    ).toBe('S');
  });

  it('awards A when missing one criterion', () => {
    expect(
      computeRank({
        timeMs: 36_000,
        parSeconds: 30,
        deaths: 0,
        fragments: 3,
        fragmentsTotal: 3,
      }),
    ).toBe('A');
  });

  it('awards B and C for slower or partial clears', () => {
    expect(
      computeRank({
        timeMs: 60_000,
        parSeconds: 30,
        deaths: 0,
        fragments: 3,
        fragmentsTotal: 3,
      }),
    ).toBe('B');

    expect(
      computeRank({
        timeMs: 70_000,
        parSeconds: 30,
        deaths: 2,
        fragments: 1,
        fragmentsTotal: 3,
      }),
    ).toBe('C');
  });
});

describe('bestRank & helpers', () => {
  it('keeps the higher rank', () => {
    expect(bestRank('B', 'S')).toBe('S');
    expect(bestRank('A', 'C')).toBe('A');
    expect(bestRank(undefined, 'B')).toBe('B');
  });

  it('formats milliseconds as m:ss.hh', () => {
    expect(formatTime(83_450)).toBe('1:23.45');
    expect(formatTime(0)).toBe('0:00.00');
  });

  it('computes sensible default par seconds', () => {
    expect(defaultParSeconds(60)).toBeGreaterThan(20);
  });
});
