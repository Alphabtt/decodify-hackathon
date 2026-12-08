import { beforeEach, describe, expect, it } from 'vitest';
import { GameState } from '@/systems/GameState';

describe('GameState checkpoint & anti-farming rollback', () => {
  let state: GameState;

  beforeEach(() => {
    state = new GameState();
    state.startRun('1-1');
    state.setFragmentsTotal(3);
  });

  it('rolls back unbanked coins, fragments, and score on manual restart', () => {
    state.addCoin();
    state.addFragment();
    state.markConsumed(5);
    expect(state.score).toBe(110);
    expect(state.coins).toBe(1);

    state.restartLevel();
    expect(state.score).toBe(0);
    expect(state.coins).toBe(0);
    expect(state.fragments).toBe(0);
    expect(state.isConsumed(5)).toBe(false);
  });

  it('clears the death count and timer on manual restart so S rank is reachable again', () => {
    state.rollbackForRespawn();
    state.levelTimeMs = 12_000;
    expect(state.deaths).toBe(1);

    state.restartLevel();
    expect(state.deaths).toBe(0);
    expect(state.levelTimeMs).toBe(0);
  });

  it('banks progress at checkpoints and only rolls back items after the checkpoint', () => {
    state.addCoin();
    state.markConsumed(1);
    state.reachCheckpoint('1-1', 400, 300);

    state.addFragment();
    state.markConsumed(9);
    expect(state.score).toBe(110);

    state.rollbackForRespawn();
    expect(state.deaths).toBe(1);
    expect(state.coins).toBe(1);
    expect(state.fragments).toBe(0);
    expect(state.score).toBe(10);
    expect(state.isConsumed(1)).toBe(true);
    expect(state.isConsumed(9)).toBe(false);
  });
});
