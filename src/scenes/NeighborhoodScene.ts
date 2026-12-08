/**
 * NeighborhoodScene
 * ─────────────────────────────────────────────────────────────────────────────
 * Main house-interior hub, Dragon Warrior style tile rendering.
 *
 * Art: original tiles from scripts/art/house_art.py ("house-tiles" sheet,
 * frame names in src/game/houseTiles.ts). Furniture is the FURNITURE list
 * below; solid pieces block walking.
 *
 * Object positions (wife, dryer, exits) are taken directly from the values
 * in public/assets-active/maps/new-house.json Objects layer so they never drift.
 *
 * Talk-to-wife and dryer beats live in data: src/data/areas/house.json and the
 * "house:wife" event of each quest in src/data/quests/.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF, KID_DEF, WIFE_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { HOUSE, type HouseFrame } from "../game/houseTiles";
import { characterBody, Wanderer } from "../game/Wanderer";

// ── Tile constants ─────────────────────────────────────────────────────────
const TILE = 16;

// ── Tile-type IDs used in the MAP array ───────────────────────────────────
const W = 1;   // wall  (solid)
const L = 2;   // living room floor  (warm)
const K = 3;   // kitchen floor      (cool)
const H = 4;   // hallway floor      (neutral)
const M = 5;   // mudroom floor      (concrete)
const D = 6;   // garage door        (solid wall bump marker)
const S = 7;   // basement door      (solid wall bump marker: opens, then down)
const U = 8;   // bathroom stairs up (walkable exit marker)
const P = 9;   // front door         (solid wall bump marker — Dome Hepot)
const B = 10;  // back door          (solid wall bump marker — backyard, quest 3)

const WALKABLE = new Set([L, K, H, M, U]);

// ── Five rooms, Dragon Warrior style ──────────────────────────────────────
//
//   ┌─────────────┬─────────────┬─────────────────────┐
//   │ LIVING ROOM │   DINING    │      KITCHEN        │
//   │  (wife ♥)   =    ROOM     =  (washer/dryer ○)   │
//   └────────┬────┴─────────────┴──────────┬──────────┘
//            │                            │
//   ┌────────┴────────────────────────────┴───────────┐
//   │                 HALLWAY                         │
//   │        (basement stairs ▼)  (util room →)       │
//   └────────┬────────────────────────────────────────┘
//            │
//   ┌────────┴───────────────┐
//   │   MUDROOM / ENTRY      │
//   │   (spawn ★)            │
//   │   [GARAGE ↓]           │
//   └────────────────────────┘
//
//  Doorways — 2-tile gaps in walls:
//    Living  → Hallway : cols 7–8,  row 11 passage
//    Kitchen → Hallway : cols 26–27, row 11 passage
//    Hallway → Mudroom : cols 7–8,  row 17 passage
//    Mudroom south     : cols 7–8,  row 21 (garage exit opening)
//    Living ↔ Dining ↔ Kitchen : rows 5–6 through cols 14 and 22
//
const _ = 0;
/* prettier-ignore */
const MAP: number[][] = [
  [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], //  0
  [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], //  1
  [_,_,W,W,W,W,W,W,W,W,W,P,P,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,_,_], //  2  top walls (front door 11-12)
  [_,_,W,L,L,L,L,L,L,L,L,L,L,L,W,L,L,L,L,L,L,L,W,K,K,K,K,K,K,K,K,K,K,K,W,_,_], //  3
  [_,_,W,L,L,L,L,L,L,L,L,L,L,L,W,L,L,L,L,L,L,L,W,K,K,K,K,K,K,K,K,K,K,K,W,_,_], //  4
  [_,_,W,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,K,K,K,K,K,K,K,K,K,K,K,W,_,_], //  5
  [_,_,W,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,L,K,K,K,K,K,K,K,K,K,K,K,W,_,_], //  6
  [_,_,W,L,L,L,L,L,L,L,L,L,L,L,W,L,L,L,L,L,L,L,W,K,K,K,K,K,K,K,K,K,K,K,W,_,_], //  7
  [_,_,W,L,L,L,L,L,L,L,L,L,L,L,W,L,L,L,L,L,L,L,W,K,K,K,K,K,K,K,K,K,K,K,W,_,_], //  8
  [_,_,W,L,L,L,L,L,L,L,L,L,L,L,W,L,L,L,L,L,L,L,W,K,K,K,K,K,K,K,K,K,K,K,B,_,_], //  9  back door at col 33
  [_,_,W,W,W,W,W,L,L,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,K,K,W,W,W,W,W,W,_,_], // 10  south walls + door gaps
  [_,_,_,_,_,_,_,L,L,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,K,K,_,_,_,_,_,_,_], // 11  passage tiles
  [_,_,W,W,W,W,W,H,H,W,W,W,W,S,W,W,W,W,W,W,U,U,W,W,W,W,W,H,H,W,W,W,W,W,_,_], // 12  hallway top wall (basement door 13, stairs up 20-21)
  [_,_,W,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,W,_,_], // 13
  [_,_,W,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,W,_,_], // 14
  [_,_,W,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,H,W,_,_], // 15
  [_,_,W,W,W,W,W,H,H,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,_,_], // 16  hallway bottom wall
  [_,_,_,_,_,_,_,M,M,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], // 17  passage to mudroom
  [_,_,W,W,W,W,W,M,M,W,W,W,W,W,W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], // 18  mudroom top wall
  [_,_,W,M,M,M,M,M,M,M,M,M,M,M,W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], // 19
  [_,_,W,M,M,M,M,M,M,M,M,M,M,M,W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], // 20
  [_,_,W,W,W,W,W,D,D,W,W,W,W,W,W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], // 21  mudroom bottom wall (garage at cols 7–8)
  [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], // 22
  [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_], // 23
];

const ROWS    = MAP.length;
const COLS    = MAP[0].length;
const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;

// ── Object positions (tile col/row) ──────────────────────────────────────

const WIFE_COL    = 7;           // living room centre (house.json hotspot)
const WIFE_ROW    = 6;
// The wife wanders this box: [minCol, minRow, maxCol, maxRow]. It stays clear
// of the front door (row 3 under 11-12), the hallway doorway (7-8, rows 9-10)
// and the recliner respawn on the rug (10, 7).
const WIFE_BOX: [number, number, number, number] = [4, 4, 8, 7];
// The kid's walk-on after quest 1: down the bathroom stairs, along the
// hallway and up through the living room doorway (col 8), stopping short of
// whoever is in the way. He leaves the same way.
const KID_PATH: Array<[number, number]> = [
  [20, 12],
  ...Array.from({ length: 13 }, (_, i): [number, number] => [20 - i, 13]),
  [8, 12], [8, 11], [8, 10], [8, 9],
];
const KID_STEP_MS = 150;
const SPAWN_COL   = 8;
const SPAWN_ROW   = 20;
const BASEMENT_DOOR_COL = 13;
const BASEMENT_DOOR_ROW = 12;
const BASEMENT_RETURN_COL = 13;
const BASEMENT_RETURN_ROW = 13;
const GARAGE_RETURN_COL   = 8;
const GARAGE_RETURN_ROW   = 20;
const BATHROOM_RETURN_COL = 20;
const BATHROOM_RETURN_ROW = 13;
const HOMEDEPOT_RETURN_COL = 11;
const HOMEDEPOT_RETURN_ROW = 3;
const BACKYARD_RETURN_COL = 32;
const BACKYARD_RETURN_ROW = 9;
// After a defeat: on the rug between the couch and the coffee table, near the wife.
const RECLINER_COL = 10;
const RECLINER_ROW = 7;


// ── Floor frame lookup ─────────────────────────────────────────────────────
const FLOOR_FRAME: Record<number, number> = {
  [L]: HOUSE.livingFloor,
  [K]: HOUSE.kitchenFloor,
  [H]: HOUSE.hallFloor,
  [M]: HOUSE.mudFloor,
};

// ── Furniture: [col, row, frame, solid] ───────────────────────────────────
// Wall pieces (window, TV, pictures, doors) sit on wall tiles.
const FURNITURE: [number, number, HouseFrame, boolean?][] = [
  // Living room
  [3, 3, "bookshelf", true],
  [5, 2, "tv"], [5, 3, "tvStand", true],
  [8, 2, "window"], [9, 2, "window"],
  [11, 2, "door"], [12, 2, "door"],
  [13, 3, "plant", true],
  [10, 6, "coffeeTable", true],
  [10, 7, "rug"],
  [9, 8, "couchLeft", true], [10, 8, "couchMid", true], [11, 8, "couchRight", true],
  [12, 8, "endTable", true],
  [3, 9, "plant", true],
  // Dining room
  [16, 2, "picture"], [18, 2, "window"], [20, 2, "picture"],
  [17, 6, "tableLeft", true], [18, 6, "tableRight", true],
  [16, 6, "chair", true], [19, 6, "chair", true],
  [15, 3, "plant", true], [21, 3, "plant", true],
  [18, 8, "rug"],
  // Kitchen: counters and laundry along the north wall
  [24, 2, "window"], [30, 2, "window"],
  [23, 3, "counter", true], [24, 3, "sink", true], [25, 3, "counter", true],
  [26, 3, "stove", true], [27, 3, "dryer", true], [28, 3, "washer", true],
  [29, 3, "counter", true], [30, 3, "junkDrawer", true], [31, 3, "counter", true],
  [33, 3, "fridge", true],
  [29, 7, "tableLeft", true], [30, 7, "tableRight", true],
  [28, 7, "chair", true], [31, 7, "chair", true],
  [34, 9, "door"],
  // Hallway
  [4, 12, "picture"], [11, 12, "picture"], [17, 12, "picture"], [24, 12, "picture"], [31, 12, "picture"],
  [3, 13, "plant", true], [32, 13, "plant", true],
  [28, 16, "utilityDoor"],
  [14, 12, "lightSwitch"],
  [20, 12, "stairsUpLeft"], [21, 12, "stairsUpRight"],
  // Mudroom
  [4, 18, "coatHooks"], [11, 18, "coatHooks"],
  [4, 19, "bench", true], [5, 19, "bench", true],
  [12, 20, "shoes", true],
  ...Array.from({ length: 28 }, (_, i): [number, number, HouseFrame] => [4 + i, 14, "runner"]),
  [7, 21, "garageDoor"], [8, 21, "garageDoor"],
];

// ── Scene ─────────────────────────────────────────────────────────────────
type NeighborhoodSpawn = "default" | "basement" | "garage" | "bathroom" | "homedepot" | "frontyard" | "backyard" | "recliner";

export class NeighborhoodScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private wife!: Wanderer;
  // Tiles occupied by solid NPCs — player cannot walk into them
  private npcTiles = new Set<string>();
  private spawn: NeighborhoodSpawn = "default";
  private basementDoor!: Phaser.GameObjects.Image;
  private doorOpening = false;

  constructor() {
    super("NeighborhoodScene");
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  init(data?: { spawn?: NeighborhoodSpawn }): void {
    this.spawn = data?.spawn ?? "default";
  }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "house",
      mover: () => this.mover,
      hotspotAt: (id) => (id === "wife" ? this.wife.tile : undefined),
      onHotspot: (id) => {
        if (id === "wife") this.wife.faceToward(this.mover.col, this.mover.row);
        return false;
      },
      cameo: (id, move) => (id === "kid" ? this.kidCameo(move) : Promise.resolve()),
    });
    this.npcTiles.clear();

    this.drawTiles();
    this.placeDecorations();
    this.placeCharacters();
    this.kit.create();

    setFieldBounds(this.cameras.main, WORLD_W, WORLD_H);
    this.cameras.main.startFollow(this.mover.phaserSprite, true, 0.1, 0.1);

    this.kit.enter();
  }

  update(_time: number, delta: number): void {
    const free = this.kit.update(delta);
    this.wife.update(delta, free && this.kit.isIdle);
    if (!free) return;

    this.mover.update(
      this.kit.cursors,
      delta,
      (col, row) => this.canWalkTo(col, row),
      (col, row) => this.onLand(col, row),
      (col, row) => this.onBump(col, row),
    );
  }

  // ── Tile rendering ─────────────────────────────────────────────────────────

  private tile(col: number, row: number, frame: number): Phaser.GameObjects.Image {
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "house-tiles", frame);
  }

  private isFloor(col: number, row: number): boolean {
    return WALKABLE.has(MAP[row]?.[col]);
  }

  private drawTiles(): void {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const tid = MAP[row][col];
        const floor = FLOOR_FRAME[tid];
        if (floor !== undefined) {
          this.tile(col, row, floor);
        } else {
          // Walls, door markers and the space outside the rooms.
          this.tile(col, row, this.isFloor(col, row + 1) && tid !== 0 ? HOUSE.wallFace : HOUSE.wallTop);
        }
      }
    }
  }

  // ── Furniture ──────────────────────────────────────────────────────────────

  private placeDecorations(): void {
    for (const [col, row, frame, solid] of FURNITURE) {
      this.tile(col, row, HOUSE[frame]);
      if (solid) this.npcTiles.add(`${col},${row}`);
    }
    this.doorOpening = false;
    this.basementDoor = this.tile(BASEMENT_DOOR_COL, BASEMENT_DOOR_ROW, HOUSE.basementDoor);
  }

  /** Dad walks into the basement door: it swings open, a beat, then down he goes. */
  private openBasementDoor(): void {
    if (this.doorOpening || !this.kit.isIdle) return;
    this.doorOpening = true;
    this.basementDoor.setFrame(HOUSE.basementDoorOpen);
    this.time.delayedCall(260, () => this.kit.goto("BasementScene"));
  }

  // ── Characters ─────────────────────────────────────────────────────────────

  private placeCharacters(): void {
    const dadChar = new CharacterSprite(this, 0, 0, DAD_DEF);
    const spawnTable: Record<NeighborhoodSpawn, { col: number; row: number }> = {
      default: { col: SPAWN_COL, row: SPAWN_ROW },
      basement: { col: BASEMENT_RETURN_COL, row: BASEMENT_RETURN_ROW },
      garage: { col: GARAGE_RETURN_COL, row: GARAGE_RETURN_ROW },
      bathroom: { col: BATHROOM_RETURN_COL, row: BATHROOM_RETURN_ROW },
      homedepot: { col: HOMEDEPOT_RETURN_COL, row: HOMEDEPOT_RETURN_ROW },
      frontyard: { col: HOMEDEPOT_RETURN_COL, row: HOMEDEPOT_RETURN_ROW },
      backyard: { col: BACKYARD_RETURN_COL, row: BACKYARD_RETURN_ROW },
      recliner: { col: RECLINER_COL, row: RECLINER_ROW },
    };
    const spawn = spawnTable[this.spawn] ?? spawnTable.default;
    const spawnCol = spawn.col;
    const spawnRow = spawn.row;
    this.mover = new GridMover(this, dadChar, TILE, spawnCol, spawnRow);

    this.wife = new Wanderer(this, characterBody(new CharacterSprite(this, 0, 0, WIFE_DEF)), {
      home: [WIFE_COL, WIFE_ROW],
      box: WIFE_BOX,
      restFacing: "down",
      canStand: (col, row) => this.isFloor(col, row) && !this.npcTiles.has(`${col},${row}`),
      player: () => this.mover,
    });
  }

  // ── Kid walk-on (quest 1 ending) ───────────────────────────────────────────

  private kid?: { char: CharacterSprite; col: number; row: number };

  private kidCameo(move: "enter" | "exit"): Promise<void> {
    return move === "enter" ? this.kidEnter() : this.kidExit();
  }

  private async kidEnter(): Promise<void> {
    const taken = (c: number, r: number) =>
      (c === this.mover.col && r === this.mover.row) || this.wife.occupies(c, r);
    // Walk up the path until the next tile is taken.
    let last = 0;
    while (last + 1 < KID_PATH.length && !taken(...KID_PATH[last + 1])) last += 1;
    const [c0, r0] = KID_PATH[0];
    const char = new CharacterSprite(this, c0 * TILE + TILE / 2, r0 * TILE + TILE / 2, KID_DEF);
    this.kid = { char, col: c0, row: r0 };
    await this.walkKid(KID_PATH.slice(1, last + 1));
    const dc = this.mover.col - this.kid.col;
    char.face(Math.abs(dc) > Math.abs(this.mover.row - this.kid.row) ? (dc < 0 ? "left" : "right") : "up");
  }

  private async kidExit(): Promise<void> {
    if (!this.kid) return;
    const at = KID_PATH.findIndex(([c, r]) => c === this.kid!.col && r === this.kid!.row);
    await this.walkKid(KID_PATH.slice(0, Math.max(at, 0)).reverse());
    this.kid.char.phaserSprite.destroy();
    this.kid = undefined;
  }

  private walkKid(path: Array<[number, number]>): Promise<void> {
    const kid = this.kid!;
    return path.reduce((prev, [col, row]) => prev.then(() => new Promise<void>((resolve) => {
      const dir = row < kid.row ? "up" : row > kid.row ? "down" : col < kid.col ? "left" : "right";
      kid.col = col;
      kid.row = row;
      kid.char.walk(dir);
      this.tweens.add({
        targets: kid.char.phaserSprite,
        x: col * TILE + TILE / 2,
        y: row * TILE + TILE / 2,
        duration: KID_STEP_MS,
        onComplete: () => resolve(),
      });
    })), Promise.resolve()).then(() => kid.char.stop());
  }

  // ── Collision ──────────────────────────────────────────────────────────────

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.npcTiles.has(`${col},${row}`)) return false;
    if (this.wife.occupies(col, row)) return false;
    return WALKABLE.has(MAP[row][col]);
  }

  private onLand(col: number, row: number): void {
    if (MAP[row]?.[col] === U) {
      this.kit.goto("BathroomScene");
    }
  }

  private onBump(col: number, row: number): void {
    if (MAP[row]?.[col] === S) {
      this.openBasementDoor();
    }
    if (MAP[row]?.[col] === D) {
      this.kit.goto("GarageScene");
    }
    if (MAP[row]?.[col] === P && this.kit.isIdle) {
      // Before quest 4 the front door is the drive to Dome Hepot; after, it opens on the front yard.
      void this.kit.run("frontdoor");
    }
    if (MAP[row]?.[col] === B && this.kit.isIdle) {
      void this.kit.run("backdoor");
    }
  }
}
