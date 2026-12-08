import { ask } from '@/ai/client';
import { seededRandom } from '@/utils/math';
import { assertValidLevel, checkPlayability, validateLevel } from '@/utils/validateLevel';
import type { LevelDef, SpawnSpec, ThemeName } from '@/types';

const WIDTH = 56;
const HEIGHT = 16;

interface Chunk {
  width: number;
  build: (
    setTile: (lx: number, y: number, ch: string) => void,
    addObject: (type: string, lx: number, y: number, extra?: Record<string, unknown>) => void,
  ) => void;
}

const CHUNKS: Chunk[] = [
  {
    width: 11,
    build: (setTile, addObj) => {
      // Gap with spring boost + one-way ledge + overhead fragment.
      for (let x = 0; x < 4; x++) {
        setTile(x, 14, '#');
        setTile(x, 15, '#');
      }
      setTile(2, 13, 'S');
      for (let x = 3; x < 7; x++) setTile(x, 10, '=');
      addObj('coin', 4, 9);
      addObj('coin', 5, 9);
      addObj('fragment', 5, 8);
      for (let x = 7; x < 11; x++) {
        setTile(x, 14, '#');
        setTile(x, 15, '#');
      }
      addObj('enemy.walker', 9, 13);
    },
  },
  {
    width: 11,
    build: (setTile, addObj) => {
      // Breakable stash vault guarding a fragment.
      for (let x = 0; x < 11; x++) {
        setTile(x, 14, '#');
        setTile(x, 15, '#');
      }
      for (let x = 3; x <= 7; x++) setTile(x, 10, '#');
      setTile(3, 11, 'B');
      setTile(3, 12, 'B');
      setTile(3, 13, '#');
      setTile(7, 11, 'B');
      setTile(7, 12, 'B');
      setTile(7, 13, '#');
      addObj('coin', 4, 12);
      addObj('fragment', 5, 12);
      addObj('coin', 6, 12);
      addObj('enemy.bug', 5, 8, { range: 3 });
    },
  },
  {
    width: 12,
    build: (setTile, addObj) => {
      // Moving platform over a spike trench.
      for (let x = 0; x < 3; x++) {
        setTile(x, 14, '#');
        setTile(x, 15, '#');
      }
      for (let x = 3; x < 9; x++) {
        setTile(x, 14, '^');
        setTile(x, 15, '#');
      }
      for (let x = 9; x < 12; x++) {
        setTile(x, 14, '#');
        setTile(x, 15, '#');
      }
      addObj('platform.moving', 3, 12, { dx: 5, dy: 0, speed: 85 });
      addObj('coin', 5, 10);
      addObj('coin', 6, 10);
      addObj('coin', 7, 10);
      addObj('enemy.bug', 6, 8, { range: 3.5 });
    },
  },
  {
    width: 11,
    build: (setTile, addObj) => {
      // Firewall Sentry corridor with upper one-way bypass.
      for (let x = 0; x < 11; x++) {
        setTile(x, 14, '#');
        setTile(x, 15, '#');
      }
      for (let x = 2; x <= 6; x++) setTile(x, 11, '=');
      addObj('coin', 3, 10);
      addObj('coin', 4, 10);
      addObj('coin', 5, 10);
      addObj('enemy.sentry', 8, 13);
      addObj('fragment', 9, 10);
    },
  },
];

/**
 * Deterministic, guaranteed-solvable procedural fallback sector.
 * Used instantly whenever the AI endpoint is offline, slow, or invalid.
 */
export function buildProceduralSector(theme: ThemeName = 'neon', seed = Date.now()): LevelDef {
  const rand = seededRandom(seed);
  const grid: string[][] = Array.from({ length: HEIGHT }, () => Array(WIDTH).fill('.'));
  const objects: SpawnSpec[] = [];

  const setTile = (x: number, y: number, ch: string) => {
    if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) {
      grid[y][x] = ch;
    }
  };

  // Safe spawn zone (columns 0..6)
  for (let x = 0; x < 7; x++) {
    setTile(x, 14, '#');
    setTile(x, 15, '#');
  }
  objects.push({
    type: 'npc.oracle',
    x: 4,
    y: 13,
    name: 'ORACLE',
    lines: [
      `SECTOR SEED #${seed % 10000} COMPILED.`,
      'DASH THROUGH MAGENTA GATES AND SENTRY PACKETS.',
      'COLLECT ALL FRAGMENTS TO DECODE THIS SECTOR.',
    ],
  });

  // Pick 3 shuffled challenge chunks cleanly across columns 7..39
  const indices = [0, 1, 2, 3];
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  let cursor = 7;
  let placedCheckpoint = false;
  for (let idx = 0; idx < 3; idx++) {
    const chunk = CHUNKS[indices[idx]];
    if (cursor + chunk.width > WIDTH - 9) break;
    const base = cursor;
    chunk.build(
      (lx, y, ch) => setTile(base + lx, y, ch),
      (type, lx, y, extra) => objects.push({ type, x: base + lx, y, ...extra }),
    );
    cursor += chunk.width;
    if (!placedCheckpoint && idx === 1) {
      setTile(cursor - 1, 14, '#');
      setTile(cursor - 1, 15, '#');
      objects.push({ type: 'checkpoint', x: cursor - 1, y: 13 });
      placedCheckpoint = true;
    }
  }

  // Final runway to goal
  for (let x = cursor; x < WIDTH; x++) {
    setTile(x, 14, '#');
    setTile(x, 15, '#');
  }
  setTile(cursor + 2, 13, 'B');
  setTile(cursor + 2, 12, 'B');
  setTile(cursor + 2, 11, '#');
  objects.push({ type: 'coin', x: cursor + 5, y: 13 });
  objects.push({ type: 'coin', x: cursor + 6, y: 13 });
  if (objects.filter((o) => o.type === 'fragment').length < 3) {
    objects.push({ type: 'fragment', x: cursor + 4, y: 11 });
  }
  objects.push({ type: 'goal', x: WIDTH - 3, y: 13 });

  const level: LevelDef = {
    id: 'ai-sector',
    world: 99,
    name: `AI Sector #${Math.abs(seed) % 1000}`,
    theme,
    parTime: 34,
    source: 'procedural',
    playerStart: { x: 2, y: 13 },
    legend: {
      '#': 'solid',
      '=': 'oneway',
      '^': 'spike',
      S: 'spring',
      B: 'breakable',
    },
    hint: grid.some((row) => row.includes('S'))
      ? 'Walk onto springs to launch high. Steer in midair to cross gaps.'
      : 'Dash through cracked blocks to reach the portal.',
    map: grid.map((row) => row.join('')),
    objects,
  };

  assertValidLevel(level, 'procedural-sector');
  return level;
}

const SYSTEM_PROMPT = `You design 2D platformer levels for Decodify. Return ONE valid JSON object only (no markdown).
Schema:
{
  "id": "ai-sector",
  "world": 99,
  "name": string,
  "theme": "neon" | "glitch" | "cave" | "dusk" | "meadow",
  "playerStart": { "x": 2, "y": 13 },
  "legend": { "#": "solid", "=": "oneway", "^": "spike", "S": "spring", "B": "breakable" },
  "map": string[], // exactly 16 rows, every row exactly 56 characters
  "objects": [
    { "type": "npc.oracle", "x": number, "y": number, "name": "ORACLE", "lines": string[] },
    { "type": "coin", "x": number, "y": number },
    { "type": "fragment", "x": number, "y": number },
    { "type": "checkpoint", "x": number, "y": number },
    { "type": "enemy.walker" | "enemy.bug" | "enemy.sentry", "x": number, "y": number },
    { "type": "goal", "x": number, "y": number }
  ],
  "hint": string
}
Rules:
- Bottom two rows (14 and 15) should mostly be '#' so gaps are jumpable (<= 4 tiles wide).
- '.' is empty. Every other map char must be in legend.
- playerStart must be on an empty tile above solid ground.
- Include exactly 1 "goal" above solid ground, 3 "fragment"s, 1 "checkpoint", 6-10 "coin"s, and 2-4 enemies.`;

export interface SectorGenerationResult {
  level: LevelDef;
  usedAi: boolean;
}

/**
 * Ask an OpenAI-compatible model for a fresh playable sector, validate it with
 * `validateLevel()`, retry once on invalid shape, and fall back seamlessly to
 * `buildProceduralSector()` if offline or malformed.
 */
export async function generateAiSector(
  theme: ThemeName = 'neon',
  seed = Date.now(),
): Promise<SectorGenerationResult> {
  const prompt = `Design a playable 56x16 "${theme}" sector named "Sector-${(Math.abs(seed) % 900) + 100}" with dash-breakable ('B') shortcuts, one-way ('=') ledges, 3 fragments, 1 checkpoint, and 1 goal.`;

  const parseAndCheck = (rawText: string | null): LevelDef | null => {
    if (!rawText) return null;
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      const parsed: unknown = JSON.parse(cleaned);
      if (validateLevel(parsed, 'ai-sector').errors.length > 0) return null;
      // Structurally valid is not enough: reject sealed goals, floating spawns, etc.
      return checkPlayability(parsed as LevelDef).length === 0 ? (parsed as LevelDef) : null;
    } catch {
      return null;
    }
  };

  const firstReply = await ask(prompt, {
    system: `${SYSTEM_PROMPT}\nReply with valid JSON only. No markdown fences, no commentary.`,
    temperature: 0.7,
  });

  let generated = parseAndCheck(firstReply);

  // Only retry if the gateway actually replied (online) with malformed JSON/map;
  // when offline (`firstReply === null`), skip the retry for instant <2ms fallback.
  if (!generated && firstReply !== null) {
    const secondReply = await ask(
      `${prompt} CRITICAL: every row in map must be 56 chars, playerStart on '.', and include exactly one goal object.`,
      {
        system: `${SYSTEM_PROMPT}\nReply with valid JSON only. No markdown fences, no commentary.`,
        temperature: 0.4,
      },
    );
    generated = parseAndCheck(secondReply);
  }

  if (generated) {
    const level: LevelDef = {
      ...generated,
      id: 'ai-sector',
      world: 99,
      theme: generated.theme ?? theme,
      parTime: generated.parTime ?? 34,
      source: 'ai',
    };
    if (
      validateLevel(level, 'ai-sector').errors.length === 0 &&
      checkPlayability(level).length === 0
    ) {
      return { level, usedAi: true };
    }
  }

  return { level: buildProceduralSector(theme, seed), usedAi: false };
}
