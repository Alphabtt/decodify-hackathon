import { describe, expect, it } from 'vitest';
import { buildProceduralSector } from '@/ai/sectorGenerator';
import { THEME_NAMES } from '@/config/theme';
import { allLevels } from '@/levels/worlds';
import { checkPlayability } from '@/utils/validateLevel';
import type { LevelDef } from '@/types';

const base = (map: string[], goal: { x: number; y: number }): LevelDef => ({
  id: 't',
  world: 1,
  name: 'Test',
  playerStart: { x: 1, y: 2 },
  legend: { '#': 'solid', B: 'breakable' },
  map,
  objects: [{ type: 'goal', ...goal }],
});

describe('checkPlayability', () => {
  it('accepts every authored level', () => {
    for (const level of allLevels()) {
      expect(checkPlayability(level), level.id).toEqual([]);
    }
  });

  it('accepts procedural sectors across themes and seeds', () => {
    for (const [i, theme] of THEME_NAMES.entries()) {
      for (const seed of [1, 77, 4242 + i, Date.UTC(2026, 11, 8)]) {
        expect(checkPlayability(buildProceduralSector(theme, seed))).toEqual([]);
      }
    }
  });

  it('rejects a goal sealed inside walls', () => {
    const level = base(
      ['..........', '......###.', '......#.#.', '##########'],
      { x: 7, y: 2 },
    );
    expect(checkPlayability(level)).toContain('goal is sealed off from the spawn');
  });

  it('treats breakable walls as passable (dash-through)', () => {
    const level = base(
      ['..........', '......###.', '......B.#.', '##########'],
      { x: 7, y: 2 },
    );
    expect(checkPlayability(level)).toEqual([]);
  });

  it('rejects a spawn over a bottomless pit and a floating goal', () => {
    const level = base(['..........', '..........', '..........', '....######'], { x: 8, y: 1 });
    const problems = checkPlayability(level);
    expect(problems).toContain('playerStart has no ground beneath it');
    expect(problems).toContain('goal is not standing on ground');
  });
});
