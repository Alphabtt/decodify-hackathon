import { bus } from '@/core/EventBus';

/** The parts of a run that get rolled back when you die or restart. */
export interface ProgressSnapshot {
  coins: number;
  score: number;
  levelCoins: number;
  fragments: number;
}

export interface CheckpointState {
  levelId: string;
  /** Respawn position in pixels. */
  x: number;
  y: number;
  snapshot: ProgressSnapshot;
}

/**
 * Run state that must survive a scene restart: lives, coins, score, timer,
 * checkpoints and which level objects have already been consumed.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 *
 * Bug fix (starter): restarting a level with `R` used to keep every coin and
 * point earned during the aborted attempt while respawning the coins, so
 * score could be farmed forever. Progress is now snapshotted at level start
 * and at each checkpoint, and rolled back on death or restart.
 */
export class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Cipher fragments collected in the current level. */
  fragments = 0;
  /** Cipher fragments that exist in the current level. */
  fragmentsTotal = 0;
  /** Deaths in the current level. */
  deaths = 0;
  /** Time spent playing the current level, ms. Survives deaths. */
  levelTimeMs = 0;
  currentLevelId = '';
  checkpoint: CheckpointState | null = null;

  private levelStart: ProgressSnapshot = { coins: 0, score: 0, levelCoins: 0, fragments: 0 };
  /** Spawn indices consumed before the active checkpoint: never respawned. */
  private banked = new Set<number>();
  /** Spawn indices consumed since the last checkpoint: respawn on death. */
  private attempt = new Set<number>();

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.fragments = 0;
    this.fragmentsTotal = 0;
    this.deaths = 0;
    this.levelTimeMs = 0;
    this.checkpoint = null;
    this.banked.clear();
    this.attempt.clear();
    this.levelStart = this.snapshot();
  }

  snapshot(): ProgressSnapshot {
    return {
      coins: this.coins,
      score: this.score,
      levelCoins: this.levelCoins,
      fragments: this.fragments,
    };
  }

  /** Has this level object (by spawn index) already been taken for good? */
  isConsumed(index: number): boolean {
    return this.banked.has(index);
  }

  /** Remember that a level object was collected or defeated this attempt. */
  markConsumed(index: number | undefined): void {
    if (index === undefined) return;
    this.attempt.add(index);
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addFragment(): void {
    this.fragments += 1;
    this.addScore(100);
    bus.emit('fragments:changed', { fragments: this.fragments, total: this.fragmentsTotal });
  }

  setFragmentsTotal(total: number): void {
    this.fragmentsTotal = total;
    bus.emit('fragments:changed', { fragments: this.fragments, total: this.fragmentsTotal });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  /** Bank everything consumed so far and set the respawn point. */
  reachCheckpoint(levelId: string, x: number, y: number): void {
    this.attempt.forEach((index) => this.banked.add(index));
    this.attempt.clear();
    this.checkpoint = { levelId, x, y, snapshot: this.snapshot() };
  }

  /** The player died: undo progress since the last checkpoint (or level start). */
  rollbackForRespawn(): void {
    this.deaths += 1;
    this.attempt.clear();
    this.restore(this.checkpoint?.snapshot ?? this.levelStart);
  }

  /** Manual restart: the whole level starts over, timer and death count included. */
  restartLevel(): void {
    this.checkpoint = null;
    this.banked.clear();
    this.attempt.clear();
    this.levelTimeMs = 0;
    // Deaths feed the rank; a fresh attempt must be able to earn an S again.
    this.deaths = 0;
    this.restore(this.levelStart);
  }

  private restore(snapshot: ProgressSnapshot): void {
    this.coins = snapshot.coins;
    this.score = snapshot.score;
    this.levelCoins = snapshot.levelCoins;
    this.fragments = snapshot.fragments;
    bus.emit('coins:changed', { coins: this.coins });
    bus.emit('score:changed', { score: this.score });
    bus.emit('fragments:changed', { fragments: this.fragments, total: this.fragmentsTotal });
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.currentLevelId = '';
    this.startLevel('');
  }
}

export const gameState = new GameState();
