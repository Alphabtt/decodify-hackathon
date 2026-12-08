import { describe, expect, it } from 'vitest';
import { buildProceduralSector } from '@/ai/sectorGenerator';
import { THEME_NAMES } from '@/config/theme';
import { validateLevel } from '@/utils/validateLevel';

describe('buildProceduralSector', () => {
  it('generates valid, zero-error sectors across every theme', () => {
    for (const [idx, theme] of THEME_NAMES.entries()) {
      const sector = buildProceduralSector(theme, 100 + idx);
      const { errors, warnings } = validateLevel(sector, `proc-${theme}`);
      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);
      expect(sector.theme).toBe(theme);
      expect(sector.source).toBe('procedural');
    }
  });

  it('is deterministic for a given seed', () => {
    const a = buildProceduralSector('neon', 4242);
    const b = buildProceduralSector('neon', 4242);
    expect(a.map).toEqual(b.map);
    expect(a.objects).toEqual(b.objects);
  });
});
