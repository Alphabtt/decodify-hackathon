/** Small maths helpers used by movement code. */

/** Move `value` toward `target` by at most `maxDelta`. */
export function approach(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(value + maxDelta, target);
  if (value > target) return Math.max(value - maxDelta, target);
  return target;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function signOrZero(value: number): number {
  if (value > 0) return 1;
  if (value < 0) return -1;
  return 0;
}

/** Centre of a tile, in pixels. */
export function tileCenter(tile: number, tileSize: number): number {
  return tile * tileSize + tileSize / 2;
}

/** Deterministic pseudo-random generator, so generated art is stable. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export interface RectBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Clamp a moving platform's per-frame rider displacement `(dx, dy)` against
 * solid obstacles so riding a platform never shoves a player through walls,
 * ceilings, or floors.
 */
export function clampPlatformCarry(
  rider: RectBounds,
  dx: number,
  dy: number,
  obstacles: Iterable<RectBounds>,
): { dx: number; dy: number } {
  const eps = 0.5;
  let allowedDx = dx;
  let allowedDy = dy;
  const list = Array.isArray(obstacles) ? obstacles : Array.from(obstacles);

  if (allowedDx !== 0) {
    for (const obs of list) {
      if (rider.bottom <= obs.top + eps || rider.top >= obs.bottom - eps) continue;
      if (allowedDx > 0 && rider.left < obs.left && rider.right + allowedDx > obs.left) {
        allowedDx = Math.max(0, obs.left - rider.right);
      } else if (allowedDx < 0 && rider.right > obs.right && rider.left + allowedDx < obs.right) {
        allowedDx = Math.min(0, obs.right - rider.left);
      }
    }
  }

  const shiftedLeft = rider.left + allowedDx;
  const shiftedRight = rider.right + allowedDx;

  if (allowedDy !== 0) {
    for (const obs of list) {
      if (shiftedRight <= obs.left + eps || shiftedLeft >= obs.right - eps) continue;
      if (allowedDy < 0 && rider.bottom > obs.bottom && rider.top + allowedDy < obs.bottom) {
        allowedDy = Math.min(0, obs.bottom - rider.top);
      } else if (allowedDy > 0 && rider.top < obs.top && rider.bottom + allowedDy > obs.top) {
        allowedDy = Math.max(0, obs.top - rider.bottom);
      }
    }
  }

  return { dx: allowedDx, dy: allowedDy };
}
