/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator, the sector generator and the unit tests can use it
 * in plain Node.
 */

/**
 * The kinds of tile the level loader understands.
 * `breakable` is a corrupted block: solid, but shattered by a dash.
 */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring' | 'breakable';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
  /** Target time in seconds for an S rank. Defaults to a size-based estimate. */
  parTime?: number;
  /** Where the level came from (shown in the HUD for generated sectors). */
  source?: 'authored' | 'ai' | 'procedural';
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'neon' | 'glitch';

/** Which procedural tile set a theme draws with. */
export type TileStyle = 'grass' | 'circuit' | 'corrupt';

/** Theme colours + which tile textures to draw. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
  /** Tile set used for solid ground. Defaults to `grass`. */
  tiles?: TileStyle;
  /** `digital` backgrounds draw a circuit grid instead of hills. */
  backdrop?: 'hills' | 'digital';
  /** Music track played in levels with this theme. */
  music?: MusicTrack;
}

export type MusicTrack = 'title' | 'boot' | 'grid' | 'core';

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'lives:changed': { lives: number };
  'score:changed': { score: number };
  'fragments:changed': { fragments: number; total: number };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  'checkpoint:reached': { levelId: string };
  'player:dashed': { ready: boolean };
  'ai:status': { online: boolean; label: string };
  toast: { text: string };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  score: number;
  lives: number;
  /** Time spent in the level, ms (complete runs only). */
  timeMs?: number;
  fragments?: number;
  fragmentsTotal?: number;
  deaths?: number;
  rank?: Rank;
}

export type Rank = 'S' | 'A' | 'B' | 'C';
