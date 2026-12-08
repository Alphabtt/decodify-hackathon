import { SAVE_KEY } from '@/config/game';
import { bestRank } from '@/utils/rank';
import type { Rank } from '@/types';

/** Minimal storage interface so the save system is testable in Node. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BestEntry {
  coins: number;
  score: number;
  /** Most cipher fragments found in one clear. */
  fragments?: number;
  /** Fastest clear, ms. */
  timeMs?: number;
  /** Best rank achieved. */
  rank?: Rank;
}

export interface SaveData {
  version: 2;
  /** Level ids the player may enter. */
  unlocked: string[];
  /** Personal bests per level id. */
  best: Record<string, BestEntry>;
}

const DEFAULT_UNLOCKED = ['1-1'];

function defaultSave(): SaveData {
  return { version: 2, unlocked: [...DEFAULT_UNLOCKED], best: {} };
}

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Progress persistence. Deliberately boring: one JSON blob, one version field.
 *
 * v1 -> v2 added fragments, best time and rank to each best entry. Old v1
 * saves are migrated instead of silently resetting a player's progress.
 */
export class SaveManager {
  private data: SaveData;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return this.migrate(JSON.parse(raw) as unknown);
    } catch {
      return defaultSave();
    }
  }

  private migrate(raw: unknown): SaveData {
    if (!isRecord(raw)) return defaultSave();
    if (raw.version !== 1 && raw.version !== 2) return defaultSave();

    const unlocked = Array.isArray(raw.unlocked)
      ? raw.unlocked.filter((id): id is string => typeof id === 'string')
      : [];

    const best: Record<string, BestEntry> = {};
    if (isRecord(raw.best)) {
      for (const [id, entry] of Object.entries(raw.best)) {
        if (!isRecord(entry)) continue;
        best[id] = {
          coins: typeof entry.coins === 'number' ? entry.coins : 0,
          score: typeof entry.score === 'number' ? entry.score : 0,
          fragments: typeof entry.fragments === 'number' ? entry.fragments : undefined,
          timeMs: typeof entry.timeMs === 'number' ? entry.timeMs : undefined,
          rank: isRank(entry.rank) ? entry.rank : undefined,
        };
      }
    }

    return {
      version: 2,
      unlocked: [...new Set([...DEFAULT_UNLOCKED, ...unlocked])],
      best,
    };
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode / quota — progress simply will not persist.
    }
  }

  get snapshot(): SaveData {
    return {
      version: this.data.version,
      unlocked: [...this.data.unlocked],
      best: { ...this.data.best },
    };
  }

  isUnlocked(levelId: string): boolean {
    return this.data.unlocked.includes(levelId);
  }

  unlock(levelId: string): void {
    if (this.isUnlocked(levelId)) return;
    this.data.unlocked.push(levelId);
    this.persist();
  }

  /** Unlock every provided level id (used by the Level Select judge shortcut). */
  unlockAll(levelIds: string[]): void {
    let changed = false;
    for (const id of levelIds) {
      if (!this.isUnlocked(id)) {
        this.data.unlocked.push(id);
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  bestFor(levelId: string): BestEntry | undefined {
    return this.data.best[levelId];
  }

  recordBest(levelId: string, entry: BestEntry): void {
    const previous = this.data.best[levelId];
    const times = [previous?.timeMs, entry.timeMs].filter(
      (value): value is number => typeof value === 'number',
    );
    const next: BestEntry = {
      coins: Math.max(previous?.coins ?? 0, entry.coins),
      score: Math.max(previous?.score ?? 0, entry.score),
    };
    if (previous?.fragments !== undefined || entry.fragments !== undefined) {
      next.fragments = Math.max(previous?.fragments ?? 0, entry.fragments ?? 0);
    }
    if (times.length > 0) {
      next.timeMs = Math.min(...times);
    }
    const rank = bestRank(previous?.rank, entry.rank);
    if (rank !== undefined) {
      next.rank = rank;
    }
    this.data.best[levelId] = next;
    this.persist();
  }

  reset(): void {
    this.data = defaultSave();
    this.persist();
  }
}

function isRank(value: unknown): value is Rank {
  return value === 'S' || value === 'A' || value === 'B' || value === 'C';
}

export const save = new SaveManager();
