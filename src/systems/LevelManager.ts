import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import { BreakableBlock } from '@/entities/BreakableBlock';
import { Spikes } from '@/entities/Spikes';
import { Spring } from '@/entities/Spring';
import { gameState } from '@/systems/GameState';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { Goal } from '@/entities/Goal';
import type { LevelDef, TileKind, TileStyle } from '@/types';

const CONSUMABLE_TYPES = new Set(['coin', 'fragment']);

function tileTexturesFor(style: TileStyle | undefined): { top: string; fill: string } {
  switch (style) {
    case 'circuit':
      return { top: TEX.tileCircuitTop, fill: TEX.tileCircuitFill };
    case 'corrupt':
      return { top: TEX.tileCorruptTop, fill: TEX.tileCorruptFill };
    default:
      return { top: TEX.tileGrass, fill: TEX.tileDirt };
  }
}

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw theme-appropriate tiles (`grass`, `circuit`, or `corrupt`)
 *  - build *merged* static bodies for solid and one-way runs
 *  - spawn BreakableBlocks, Spikes, Springs, and registry objects
 *  - answer `isSolidAt()` / `isGroundAt()` for enemies and other systems
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;

  goal?: Goal;

  private solidGrid = new Set<string>();
  private groundGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
    // Solid left/right edges so BIT cannot walk off the map. Top stays open for
    // tall spring launches; bottom stays open so falling into a pit is lethal.
    this.scene.physics.world.setBoundsCollision(true, true, false, false);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  /** Is the tile under this world position solid? */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  /** Is the tile under this world position walkable ground (solid, oneway, or breakable)? */
  isGroundAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.groundGrid.has(`${col},${row}`);
  }

  /** Remove a shattered breakable block from the collision lookups. */
  clearTileAt(tx: number, ty: number): void {
    const key = `${tx},${ty}`;
    this.solidGrid.delete(key);
    this.groundGrid.delete(key);
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    const theme = resolveTheme(this.def.theme);
    const { top, fill } = tileTexturesFor(theme.tiles);

    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            this.groundGrid.add(`${x},${y}`);
            const exposedTop = this.kindAt(x, y - 1) !== 'solid';
            this.scene.add.image(px, py, exposedTop ? top : fill).setDepth(DEPTH.tiles);
            break;
          }
          case 'oneway':
            this.groundGrid.add(`${x},${y}`);
            this.scene.add.image(px, py, TEX.tileOneway).setDepth(DEPTH.oneway);
            break;
          case 'breakable':
            this.groundGrid.add(`${x},${y}`);
            this.spawned.push(new BreakableBlock(this.scene, px, py, x, y));
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
        }
      }
    }
  }

  /**
   * One body per contiguous run of tiles, not one per tile. Fewer bodies means
   * fewer collision checks and no "catching" on seams between tiles.
   */
  private buildBodies(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'solid', false);
      this.buildRunsInRow(y, 'oneway', true);
    }
  }

  private buildRunsInRow(y: number, kind: TileKind, oneWay: boolean): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;
      const cy = y * this.tileSize + this.tileSize / 2;

      const rect = this.scene.add.rectangle(cx, cy, width, this.tileSize, 0x000000, 0);
      this.scene.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        this.solids.add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    const objects = this.def.objects ?? [];
    const totalFragments = objects.filter((o) => o.type === 'fragment').length;
    gameState.setFragmentsTotal(totalFragments);

    objects.forEach((spec, index) => {
      const isConsumable = CONSUMABLE_TYPES.has(spec.type) || spec.type.startsWith('enemy.');
      if (isConsumable && gameState.isConsumed(index)) return;

      const world = {
        ...spec,
        spawnIndex: index,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) return;
      this.spawned.push(object);

      // Keep the FIRST goal, matching validateLevel()'s documented contract.
      if (spec.type === 'goal' && !this.goal) this.goal = object as Goal;
    });
  }
}
