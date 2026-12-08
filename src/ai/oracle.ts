import { ask, askLines } from '@/ai/client';
import { bus } from '@/core/EventBus';
import type { Npc } from '@/entities/Npc';

export interface OracleContext {
  levelId: string;
  levelName: string;
  theme?: string;
  deaths: number;
  fragments: number;
  fragmentsTotal: number;
}

const OFFLINE_HINTS: Record<string, string> = {
  meadow: 'ORACLE TIP: Press Shift or X in mid-air to Data-Dash across wide gaps and break magenta blocks.',
  dusk: 'ORACLE TIP: Hold S or Down on wooden platforms to drop through, and dash through Glitch Bugs.',
  cave: 'ORACLE TIP: Jump + Double-Jump + Dash gives maximum reach across the Overclock Canyon.',
  neon: 'ORACLE TIP: Dash directly into red Firewall Packets to slice them mid-flight for +25 points!',
  glitch: 'ORACLE TIP: Hit the green Checkpoint terminals to bank your Cipher Fragments before tough jumps.',
};

/** After a failed call, skip the network for this long and use offline content. */
const OFFLINE_BACKOFF_MS = 60_000;

/**
 * GameScene is recreated on every death and restart, so without caching each
 * respawn fired a fresh LLM request and re-announced ORACLE's status.
 * Dialogue is cached per level + death count (ORACLE still reacts to deaths),
 * the status badge shows once per level, and failures back off for a minute.
 */
const dialogueCache = new Map<string, Promise<string[] | null>>();
const announced = new Set<string>();
let offlineUntil = 0;

function isBackingOff(): boolean {
  return Date.now() < offlineUntil;
}

function markOffline(): void {
  offlineUntil = Date.now() + OFFLINE_BACKOFF_MS;
}

/**
 * Non-blocking background enhancement of ORACLE's dialogue.
 * Never stalls gameplay; authored JSON lines remain active if offline.
 */
export function enhanceNpcDialogue(npc: Npc, context: OracleContext): void {
  const levelKey = `${context.levelId}:${context.levelName}`;
  const key = `${levelKey}:${context.deaths}`;

  let request = dialogueCache.get(key);
  if (!request) {
    if (isBackingOff()) {
      request = Promise.resolve(null);
    } else {
      const prompt = [
        `You are ${npc.npcName}, an AI terminal inside the cyber-platformer Decodify.`,
        `Player BIT is in level ${context.levelId} ("${context.levelName}", theme: ${context.theme ?? 'meadow'}).`,
        `Deaths so far: ${context.deaths}. Cipher Fragments collected: ${context.fragments}/${context.fragmentsTotal}.`,
        `Write exactly 3 crisp lines (max 11 words each) reacting to the stage and hinting at Dash (Shift/X) or hazards.`,
        `Plain text lines only, no quotes, no numbering.`,
      ].join(' ');

      request = askLines(prompt, { temperature: 0.7 }).then((lines) => {
        if (!lines || lines.length === 0) {
          // Do not cache failures: a later attempt may find the server online.
          dialogueCache.delete(key);
          markOffline();
          return null;
        }
        return lines;
      });
      dialogueCache.set(key, request);
    }
  }

  void request.then((lines) => {
    if (!npc.active) return;
    const online = Boolean(lines && lines.length > 0);
    if (lines && online) npc.setLines(lines.slice(0, 3));

    if (announced.has(levelKey)) return;
    announced.add(levelKey);
    bus.emit('ai:status', online
      ? { online: true, label: 'ORACLE LIVE' }
      : { online: false, label: 'OFFLINE FALLBACK' });
  });
}

/**
 * Triggered after repeated deaths on a stage: fetches a one-line tactical
 * tip from the LLM, falling back to a curated theme tip if offline.
 */
export function requestAdaptiveHint(context: OracleContext): void {
  const fallback = OFFLINE_HINTS[context.theme ?? 'meadow'] ?? OFFLINE_HINTS.meadow;
  if (isBackingOff()) {
    bus.emit('toast', { text: fallback });
    return;
  }

  const prompt = `In 1 short sentence (max 14 words), give BIT a helpful platforming tip for "${context.levelName}" (${context.theme ?? 'neon'} theme) after ${context.deaths} deaths. Mention Dash (Shift/X) or double jump.`;

  void ask(prompt, { temperature: 0.6 }).then((reply) => {
    if (!reply) markOffline();
    const tip = reply ? `ORACLE: ${reply.replace(/^["']|["']$/g, '').slice(0, 96)}` : fallback;
    bus.emit('toast', { text: tip });
  });
}
