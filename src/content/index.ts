import { registerEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { Checkpoint } from '@/entities/Checkpoint';
import { Coin } from '@/entities/Coin';
import { Fragment } from '@/entities/Fragment';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { FirewallSentry } from '@/entities/enemies/FirewallSentry';
import { GlitchBug } from '@/entities/enemies/GlitchBug';
import { Walker } from '@/entities/enemies/Walker';

/**
 * Every object in a level JSON is created by a factory registered below.
 * Built-in starter types come first, followed by Decodify's custom cast,
 * checkpoints, cipher fragments, and original enemies.
 */

function spawnIndexOf(spec: { [key: string]: unknown }): number | undefined {
  return typeof spec.spawnIndex === 'number' ? spec.spawnIndex : undefined;
}

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y, spawnIndexOf(spec)));

registerEntity(
  'enemy.walker',
  (scene, spec) =>
    new Walker(
      scene,
      spec.x,
      spec.y,
      spawnIndexOf(spec),
      spec.range === undefined ? undefined : Number(spec.range),
    ),
);

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* -------------------------------------------------------- custom entities */

registerEntity(
  'fragment',
  (scene, spec) => new Fragment(scene, spec.x, spec.y, spawnIndexOf(spec)),
);

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity(
  'enemy.bug',
  (scene, spec) =>
    new GlitchBug(scene, spec.x, spec.y, Number(spec.range ?? 3.5), spawnIndexOf(spec)),
);

registerEntity(
  'enemy.sentry',
  (scene, spec) => new FirewallSentry(scene, spec.x, spec.y, spawnIndexOf(spec)),
);

registerEntity('npc.oracle', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'ORACLE'),
    lines: Array.isArray(spec.lines)
      ? spec.lines.map(String)
      : ['SYSTEM SIGNAL DETECTED.', 'DASH THROUGH CORRUPTED BLOCKS WITH SHIFT OR X.'],
    texture: typeof spec.texture === 'string' ? spec.texture : TEX.oracle,
  });
});
