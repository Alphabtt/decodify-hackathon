import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "neon"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * `tiles` picks the procedural tile set, `backdrop` the parallax style and
 * `music` the synth track.
 */
export const THEMES: Record<ThemeName, Theme> = {
  /** World 1: the last uncorrupted sector. */
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
    tiles: 'grass',
    backdrop: 'hills',
    music: 'boot',
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
    tiles: 'grass',
    backdrop: 'hills',
    music: 'boot',
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
    tiles: 'grass',
    backdrop: 'hills',
    music: 'boot',
  },
  /** World 2: the neon data grid. */
  neon: {
    sky: 0x070b1f,
    hillFar: 0x13204a,
    hillNear: 0x1d2f6b,
    cloud: 0x38e1ff,
    accent: 0x38e1ff,
    tiles: 'circuit',
    backdrop: 'digital',
    music: 'grid',
  },
  /** World 2 finale: the corrupted core. */
  glitch: {
    sky: 0x14051a,
    hillFar: 0x2d0b33,
    hillNear: 0x4a1150,
    cloud: 0xff3d81,
    accent: 0xff3d81,
    tiles: 'corrupt',
    backdrop: 'digital',
    music: 'core',
  },
};

export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
