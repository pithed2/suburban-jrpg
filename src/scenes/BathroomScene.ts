/**
 * BathroomScene: dungeon for quest 2 (Unclog the Bathroom).
 * ─────────────────────────────────────────────────────────────────────────
 * Compact maze. Linen closet (TP side quest), vanity/sink, shower stall
 * (rubber ducky side quest), and the toilet nook boss room at the south end.
 *
 * This file only draws the map and handles exits. Hotspots, encounter tables
 * and quest beats live in src/data/areas/bathroom.json.
 *
 * MAP legend
 * ──────────
 *  W = 1  solid wall
 *  F = 2  floor (walkable)
 *  X = 3  exit tile (stairs), returns to the house
 *
 * The stairs land on a short stretch of upstairs hallway, then the bathroom
 * door. The door is a locked-door hotspot ("door:bathroom") until Dad finds
 * the privacy key (quest 2).
 *
 * Art: original tiles from scripts/art/bathroom_art.py (bathroom-tiles sheet).
 * Fixtures (tub, vanity, shelves) are listed in src/game/maps/bathroom.ts.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { BATH } from "../game/bathroomTiles";
import { HOUSE } from "../game/houseTiles";
import { DOOR, F, FIXTURES, isGrimy, isLanding, MAP, PIPE_ROW, W, X } from "../game/maps/bathroom";

const TILE = 16;

const ROWS    = MAP.length;
const COLS    = MAP[0].length;
const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;

// Boss tile (the toilet hotspot in src/data/areas/bathroom.json)
const TOILET_PX = { col: 11, row: 13 };

export class BathroomScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private toiletSprite!: Phaser.GameObjects.Image;
  /** Andy's 32 px boss toilet, drawn over the tile while the clog boss is alive. */
  private bossToilet!: Phaser.GameObjects.Image;
  private door!: Phaser.GameObjects.Image;
  private readonly solid = new Set<string>();

  constructor() { super("BathroomScene"); }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "bathroom",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => { this.syncToilet(); this.syncDoor(); },
    });

    this.drawTiles();
    this.placeDecorations();
    this.placeToilet();
    this.door = this.tile(DOOR.col, DOOR.row, BATH.door);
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
      (c, r) => this.canWalkTo(c, r),
      (c, r) => this.onLand(c, r),
      (c, r) => this.kit.bump(c, r),
    );
  }

  // ── Tile rendering ───────────────────────────────────────────────────────

  private tile(col: number, row: number, frame: number): Phaser.GameObjects.Image {
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "bathroom-tiles", frame);
  }

  private isFloor(col: number, row: number): boolean {
    const t = MAP[row]?.[col];
    return t === F || t === X;
  }

  private drawTiles(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = MAP[r][c];
        if (t === 0) continue;
        if (t === X) {
          this.tile(c, r, BATH.stairs);
        } else if (isLanding(c, r)) {
          this.add.image(c * TILE + TILE / 2, r * TILE + TILE / 2, "house-tiles", HOUSE.hallFloor);
        } else if (t === W) {
          const pipe = r === PIPE_ROW.row && c >= PIPE_ROW.from && c <= PIPE_ROW.to;
          const face = this.isFloor(c, r + 1);
          this.tile(c, r, face ? (pipe ? BATH.wallPipe : BATH.wallFace) : BATH.wallTop);
        } else {
          this.tile(c, r, isGrimy(c, r) ? BATH.grimyFloor : BATH.floor);
        }
      }
    }
  }

  private placeDecorations(): void {
    for (const f of FIXTURES) {
      this.tile(f.col, f.row, BATH[f.frame as keyof typeof BATH]);
      if (f.solid) this.solid.add(`${f.col},${f.row}`);
    }
  }

  private placeToilet(): void {
    this.toiletSprite = this.tile(TOILET_PX.col, TOILET_PX.row, BATH.toiletClogged);
    // Bottom edge on the toilet tile's bottom edge, centred on its column.
    this.bossToilet = this.add.image(
      TOILET_PX.col * TILE + TILE / 2, (TOILET_PX.row + 1) * TILE, "toilet-boss-world",
    ).setOrigin(0.5, 1);
  }

  private syncToilet(): void {
    const defeated = Boolean(this.kit.state.flags.clogBossDefeated);
    this.toiletSprite.setFrame(defeated ? BATH.toiletClean : BATH.toiletClogged).setVisible(defeated);
    this.bossToilet.setVisible(!defeated);
  }

  private syncDoor(): void {
    this.door.setFrame(this.kit.isDoorLocked("door:bathroom") ? BATH.door : BATH.doorOpen);
  }

  private placePlayer(): void {
    const char = new CharacterSprite(this, 0, 0, DAD_DEF);
    this.mover = new GridMover(this, char, TILE, 11, 1);
  }

  // ── Collision and exits ──────────────────────────────────────────────────

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.kit.isBlocked(col, row)) return false;
    if (this.solid.has(`${col},${row}`)) return false;
    const t = MAP[row][col];
    return t === F || t === X;
  }

  private onLand(col: number, row: number): void {
    if (MAP[row][col] === X) {
      this.kit.goto("NeighborhoodScene", "bathroom");
      return;
    }
    this.kit.onStep();
  }
}
