import { describe, expect, it } from 'vitest';
import { buildProceduralSector } from '@/ai/sectorGenerator';
import { kindForChar } from '@/data/legend';
import { WORLDS } from '@/levels/worlds';
import type { LevelDef } from '@/types';

function auditLevelGeometry(lvl: LevelDef): string[] {
  const issues: string[] = [];
  const h = lvl.map.length;
  const w = lvl.map[0]?.length ?? 0;

  const kind = (x: number, y: number) => {
    if (y < 0 || y >= h || x < 0 || x >= w) return 'oob';
    return kindForChar(lvl, lvl.map[y][x]) ?? 'empty';
  };

  const ps = lvl.playerStart;
  if (kind(ps.x, ps.y) !== 'empty') {
    issues.push(`${lvl.id}: playerStart (${ps.x},${ps.y}) is not on empty tile`);
  }
  if (!['solid', 'oneway', 'breakable'].includes(kind(ps.x, ps.y + 1))) {
    issues.push(`${lvl.id}: playerStart (${ps.x},${ps.y}) has no ground directly below`);
  }

  for (const [i, obj] of (lvl.objects ?? []).entries()) {
    const x = Math.round(obj.x);
    const y = Math.round(obj.y);
    const at = kind(x, y);
    const below = kind(x, y + 1);

    if (at !== 'empty') {
      issues.push(`${lvl.id}: objects[${i}] (${obj.type} at ${x},${y}) overlaps ${at} tile`);
    }

    if (
      ['npc.oracle', 'npc.keeper', 'enemy.walker', 'enemy.sentry', 'checkpoint', 'goal'].includes(
        obj.type,
      )
    ) {
      if (!['solid', 'oneway', 'breakable'].includes(below)) {
        issues.push(`${lvl.id}: objects[${i}] (${obj.type} at ${x},${y}) is floating (${below})`);
      }
    }

    if (obj.type === 'goal' && (kind(x, y - 1) !== 'empty' || kind(x, y - 2) !== 'empty')) {
      issues.push(`${lvl.id}: goal at (${x},${y}) lacks 3-tile vertical clearance`);
    }

    if (obj.type === 'checkpoint' && kind(x, y - 1) !== 'empty') {
      issues.push(`${lvl.id}: checkpoint at (${x},${y}) lacks 2-tile vertical clearance`);
    }

    if (obj.type === 'platform.moving') {
      const dx = Number(obj.dx ?? 0);
      const dy = Number(obj.dy ?? 0);
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2));
      for (let s = 0; s <= steps; s++) {
        const px = obj.x + (dx * s) / steps;
        const py = Math.round(obj.y + (dy * s) / steps);
        for (const off of [-1, 0, 1]) {
          const tx = Math.round(px + off);
          const k = kind(tx, py);
          if (k === 'solid' || k === 'breakable') {
            issues.push(
              `${lvl.id}: moving platform (${obj.x},${obj.y}) clips ${k} at (${tx},${py})`,
            );
          }
        }
      }
    }
  }

  return issues;
}

describe('campaign and procedural level geometry integrity', () => {
  it('places every object, platform sweep, checkpoint, and goal cleanly across all 5 campaign levels', () => {
    const campaign = WORLDS.flatMap((w) => w.levels);
    expect(campaign).toHaveLength(5);

    for (const lvl of campaign) {
      expect(auditLevelGeometry(lvl)).toEqual([]);
      const objects = lvl.objects ?? [];
      expect(objects.filter((o) => o.type === 'fragment')).toHaveLength(3);
      expect(objects.filter((o) => o.type === 'checkpoint').length).toBeGreaterThanOrEqual(1);
      expect(objects.filter((o) => o.type === 'npc.oracle').length).toBeGreaterThanOrEqual(1);
      expect(objects.filter((o) => o.type === 'goal')).toHaveLength(1);
    }
  });

  it('places every object and platform cleanly across procedural sector seeds', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const sector = buildProceduralSector('neon', seed * 97);
      expect(auditLevelGeometry(sector)).toEqual([]);
    }
  });
});
