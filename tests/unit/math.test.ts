import { describe, expect, it } from 'vitest';
import { approach, clamp, clampPlatformCarry, tileCenter } from '@/utils/math';

describe('approach', () => {
  it('moves toward the target by at most maxDelta', () => {
    expect(approach(0, 100, 10)).toBe(10);
    expect(approach(95, 100, 10)).toBe(100);
    expect(approach(100, 0, 10)).toBe(90);
  });

  it('does nothing when already at the target', () => {
    expect(approach(50, 50, 10)).toBe(50);
  });
});

describe('clamp', () => {
  it('bounds both ends', () => {
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(0.5, 0, 1)).toBe(0.5);
  });
});

describe('tileCenter', () => {
  it('returns the middle of a tile in pixels', () => {
    expect(tileCenter(0, 32)).toBe(16);
    expect(tileCenter(3, 32)).toBe(112);
  });
});

describe('clampPlatformCarry', () => {
  const overhang = { left: 1536, right: 1664, top: 416, bottom: 448 };

  it('stops horizontal carry flush against a solid overhang instead of clipping through', () => {
    const rider = { left: 1519, right: 1535, top: 431, bottom: 455 };
    expect(clampPlatformCarry(rider, 3, 0, [overhang])).toEqual({ dx: 1, dy: 0 });

    const flushRider = { left: 1520, right: 1536, top: 431, bottom: 455 };
    expect(clampPlatformCarry(flushRider, 3, 0, [overhang])).toEqual({ dx: 0, dy: 0 });
  });

  it('stops leftward carry flush against the right side of a solid block', () => {
    const rider = { left: 1665, right: 1681, top: 431, bottom: 455 };
    expect(clampPlatformCarry(rider, -4, 0, [overhang])).toEqual({ dx: -1, dy: 0 });
  });

  it('allows carrying away from a wall or when vertically clear', () => {
    const flushLeft = { left: 1520, right: 1536, top: 431, bottom: 455 };
    expect(clampPlatformCarry(flushLeft, -3, 0, [overhang])).toEqual({ dx: -3, dy: 0 });

    const clearBelow = { left: 1520, right: 1536, top: 450, bottom: 474 };
    expect(clampPlatformCarry(clearBelow, 4, 0, [overhang])).toEqual({ dx: 4, dy: 0 });
  });

  it('stops vertical carry against a solid ceiling or floor', () => {
    const belowCeiling = { left: 1550, right: 1566, top: 449, bottom: 473 };
    expect(clampPlatformCarry(belowCeiling, 0, -5, [overhang])).toEqual({ dx: 0, dy: -1 });

    const aboveFloor = { left: 1550, right: 1566, top: 390, bottom: 414 };
    expect(clampPlatformCarry(aboveFloor, 0, 5, [overhang])).toEqual({ dx: 0, dy: 2 });
  });
});
