/**
 * BasementScene: dungeon for quest 1 (Fix the Dryer).
 * ─────────────────────────────────────────────────────────────────────────────
 * Dragon Warrior style dungeon. Winding corridors, random encounters, the
 * circuit breaker, and the Evil Heating Coil boss.
 *
 * This file only draws the map and handles exits. Hotspots, chests, encounter
 * tables and every quest beat live in src/data/areas/basement.json. FieldKit
 * runs them.
 *
 * Tiles from dungeon-16 (0x72_16x16DungeonTileset.v5.png, 16×16):
 *   Outer walls use explicit frame rules from the numbered tileset preview.
 *   Default wall = frame 32, default floor = frame 64.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { F, M, MAP, MECH_DOOR, W, X } from "../game/maps/basement";
import { MECH } from "../game/mechanicalTiles";

// ── Tile constants ─────────────────────────────────────────────────────────
const TILE = 16;

const WALL_FRAME_DEFAULT = 32;
const FLOOR_FRAMES = [64, 65, 188, 227];

const ROWS    = MAP.length;
const COLS    = MAP[0].length;
const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;

// Tiles occupied by the coil (boss) — player can't walk through it
const COIL_BLOCKED: ReadonlySet<string> = new Set(["32,19","33,19","32,20","33,20"]);

// ── Position helpers ──────────────────────────────────────────────────────
const px = (col: number, row: number) =>
  ({ x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 });

const BREAKER_PX   = px(14, 10); // wall tile at the end of the breaker hall
const STICKER_PX   = px(30, 20); // the safety sticker Dad never read
const COIL_PX      = px(32, 19); // Evil Heating Coil, bottom-right room
const BREAKER_OFF_FRAME = 48; // !other.png row 5, column 1
const BREAKER_ON_FRAME = 74;  // !other.png row 7, column 3

export class BasementScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private breakerPanel!: Phaser.GameObjects.Image;
  private coilSprite!: Phaser.GameObjects.Image;
  private mechDoor!: Phaser.GameObjects.Image;
  private spawn: "default" | "mechanical" = "default";

  constructor() {
    super("BasementScene");
  }

  init(data?: { spawn?: string }): void {
    this.spawn = data?.spawn === "mechanical" ? "mechanical" : "default";
  }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "basement",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => this.syncObjects(),
    });

    this.drawTiles();
    this.placeDecorations();
    this.placeObjects();
    this.placePlayer();
    this.kit.create();

    setFieldBounds(this.cameras.main, WORLD_W, WORLD_H);
    this.cameras.main.startFollow(this.mover.phaserSprite, true, 0.1, 0.1);

    this.kit.enter();
  }

  update(_time: number, delta: number): void {
    if (!this.kit.update(delta)) return;

    this.mover.update(
      this.kit.cursors,
      delta,
      (col, row) => this.canWalkTo(col, row),
      (col, row) => this.onLand(col, row),
      (col, row) => this.kit.bump(col, row),
    );
  }

  // ── Tile rendering ────────────────────────────────────────────────────────

  private drawTiles(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = MAP[r][c];
        if (t === 0) continue;
        const cx = c * TILE + TILE / 2;
        const cy = r * TILE + TILE / 2;

        if (t === W) {
          // The bottom border reuses the top ledge frames, flipped.
          this.add.image(cx, cy, "dungeon-16")
            .setFrame(this.getBasementWallFrame(c, r))
            .setFlipY(r === ROWS - 1)
            .setDisplaySize(TILE, TILE);
        } else if (t === M) {
          this.add.image(cx, cy, "mechanical-tiles", MECH.stairsUp).setFlipY(true);
        } else if (t === X) {
          this.add.image(cx, cy, "dungeon-16")
            .setFrame(WALL_FRAME_DEFAULT)
            .setDisplaySize(TILE, TILE);
        } else {
          this.add.image(cx, cy, "dungeon-16")
            .setFrame(this.getBasementFloorFrame(c, r))
            .setDisplaySize(TILE, TILE);
        }
      }
    }

    this.add.image(17 * TILE, 0, "stairs-down")
      .setDisplaySize(TILE * 2, TILE)
      .setOrigin(0, 0);
  }

  /**
   * Outer ring: a ledge along the top and bottom rows and a thin edge down the
   * side columns. Every other wall tile is plain brick. The map keeps one brick
   * tile between any floor and the ring (see maps/basement.ts).
   */
  private getBasementWallFrame(col: number, row: number): number {
    const lastCol = COLS - 1;

    if (row === 0 || row === ROWS - 1) {
      if (col === 0) return 16;
      if (col === lastCol) return 18;
      return 0;
    }

    if (col === 0) return 48;
    if (col === 1) return 49;
    if (col === lastCol - 1) return 49;
    if (col === lastCol) return 50;

    return WALL_FRAME_DEFAULT;
  }

  private getBasementFloorFrame(col: number, row: number): number {
    return FLOOR_FRAMES[Math.abs(col * 13 + row * 17) % FLOOR_FRAMES.length];
  }

  // ── Decorations ───────────────────────────────────────────────────────────

  private placeDecorations(): void {
    // Int-C frame 167 = cobweb. Anchored at wall corners, 2×2 tile display.
    const web = (wx: number, wy: number, alpha = 0.8) =>
      this.add.image(wx, wy, "full-set-int-c")
        .setFrame(167).setDisplaySize(TILE * 2, TILE * 2).setAlpha(alpha);

    // Int-B prop
    const propB = (col: number, row: number, frame: number, size = TILE) =>
      this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "full-set-int-b")
        .setFrame(frame).setDisplaySize(size, size);

    // NW room (insulation pipe dead end) — room cols 2-7, rows 8-12
    web(1 * TILE, 7 * TILE, 0.85);   // top-left corner
    web(1 * TILE, 12 * TILE, 0.7);   // bottom-left corner
    web(7 * TILE, 7 * TILE, 0.6);    // top-right corner
    propB(3, 10, 67); propB(4, 10, 64); propB(5, 10, 65); // old crates/stuff

    // Water stain room (cols 22-28, rows 11-14)
    web(21 * TILE, 10 * TILE, 0.8);   // top-left
    web(28 * TILE, 10 * TILE, 0.75);  // top-right
    web(21 * TILE, 14 * TILE, 0.65);  // bottom-left
    web(28 * TILE, 14 * TILE, 0.7);   // bottom-right

    // Pool noodles dead end (row 21, cols 4-12)
    web(3 * TILE, 20 * TILE, 0.75);   // west corner
    web(12 * TILE, 20 * TILE, 0.65);  // east corner
    propB(6, 21, 128); propB(7, 21, 129); propB(9, 21, 112); // pool noodles → colourful pots

    // Wire rack dead end (cols 8-14, rows 20-22)
    web(7 * TILE, 19 * TILE, 0.8);
    web(14 * TILE, 19 * TILE, 0.7);
    propB(10, 21, 8, TILE * 2);  // empty wooden shelving unit

    // Dryer boss room — heavy cobwebs in all four corners (cols 29-34, rows 17-21)
    web(28 * TILE, 16 * TILE, 0.9);  // top-left
    web(34 * TILE, 16 * TILE, 0.9);  // top-right
    web(28 * TILE, 21 * TILE, 0.8);  // bottom-left
    web(34 * TILE, 21 * TILE, 0.85); // bottom-right
    web(31 * TILE, 16 * TILE, 0.5);  // top-centre extra wisp

    // Long west corridor (col 4) — scattered single webs
    web(3 * TILE, 4 * TILE, 0.5);
    web(3 * TILE, 9 * TILE, 0.45);
    web(3 * TILE, 13 * TILE, 0.5);

    // Long east corridor (col 33) — scattered
    web(33 * TILE, 7 * TILE, 0.5);
    web(33 * TILE, 12 * TILE, 0.45);
    web(33 * TILE, 16 * TILE, 0.5);
  }

  // ── World objects ─────────────────────────────────────────────────────────

  private placeObjects(): void {
    this.breakerPanel = this.add.image(BREAKER_PX.x, BREAKER_PX.y, "obj-other")
      .setFrame(BREAKER_ON_FRAME)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(TILE, TILE);

    this.add.image(STICKER_PX.x, STICKER_PX.y, "safety-sticker")
      .setOrigin(0.5, 0.5)
      .setDisplaySize(TILE, TILE);

    this.coilSprite = this.add.image(COIL_PX.x, COIL_PX.y, "dryer-boss-world")
      .setOrigin(0.5, 0.75);

    // Quest 5: the MECHANICAL door. Locked (painted shut) until quest 5 opens it.
    this.mechDoor = this.add.image(MECH_DOOR[0] * TILE + TILE / 2, MECH_DOOR[1] * TILE + TILE / 2, "mechanical-tiles", MECH.doorClosed);
  }

  /** Breaker and coil follow the story flags. */
  private syncObjects(): void {
    const flags = this.kit.state.flags;
    this.breakerPanel.setFrame(flags.circuitBreakerOff ? BREAKER_OFF_FRAME : BREAKER_ON_FRAME);
    if (flags.bossDefeated) {
      this.coilSprite.setTexture("dryer-fixed").setDisplaySize(32, 32); // native 32 px
    } else {
      this.coilSprite.setTexture("dryer-boss-world").setDisplaySize(32, 32); // native 32 px
    }
    this.mechDoor.setFrame(this.kit.isDoorLocked("door:mechanical") ? MECH.doorClosed : MECH.doorOpen);
  }

  private placePlayer(): void {
    const char = new CharacterSprite(this, 0, 0, DAD_DEF);
    const [col, row] = this.spawn === "mechanical" ? [MECH_DOOR[0], MECH_DOOR[1] + 1] : [17, 1];
    this.mover = new GridMover(this, char, TILE, col, row);
  }

  // ── Collision and exits ───────────────────────────────────────────────────

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (COIL_BLOCKED.has(`${col},${row}`)) return false;
    if (this.kit.isBlocked(col, row)) return false;
    const t = MAP[row][col];
    return t === F || t === X || t === M;
  }

  private onLand(col: number, row: number): void {
    if (MAP[row][col] === X) {
      this.kit.goto("NeighborhoodScene", "basement");
      return;
    }
    if (MAP[row][col] === M) {
      this.kit.goto("MechanicalRoomScene", "basement");
      return;
    }
    this.kit.onStep();
  }
}
