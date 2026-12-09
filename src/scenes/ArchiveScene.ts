/**
 * ArchiveScene: the Crawlspace Archive, quest 5's side quest area.
 * ─────────────────────────────────────────────────────────────────────────
 * Down the hatch in the Mechanical Room's furnace room. Aisles between the
 * last owner's boxes. Every manual for every appliance the house ever had is
 * down here, in a box marked IMPORTANT. A bare bulb lights it, so no dark.
 *
 * The old garden hose (drain side quest) is on a reel in the nook off the
 * box room.
 *
 * Hotspots, encounters and quest beats live in src/data/areas/archive.json.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { MECH } from "../game/mechanicalTiles";
import { BULB, F, HOSE_REEL, IMPORTANT_BOX, isDarkBox, MAP, SPAWN, W, X } from "../game/maps/archive";
import { addPixelText } from "../game/uiText";

const TILE = 16;
const ROWS = MAP.length;
const COLS = MAP[0].length;

export class ArchiveScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;

  constructor() { super("ArchiveScene"); }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "archive",
      mover: () => this.mover,
      statsPanel: true,
    });

    this.drawTiles();
    this.placeProps();
    this.mover = new GridMover(this, new CharacterSprite(this, 0, 0, DAD_DEF), TILE, SPAWN[0], SPAWN[1]);
    this.kit.create();

    setFieldBounds(this.cameras.main, COLS * TILE, ROWS * TILE);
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
    );
  }

  private tile(col: number, row: number, frame: number): Phaser.GameObjects.Image {
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "mechanical-tiles", frame);
  }

  private drawTiles(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = MAP[r][c];
        if (t === F) this.tile(c, r, (c * 3 + r * 7) % 17 === 0 ? MECH.dirt : MECH.plywood);
        else if (t === X) this.tile(c, r, MECH.ladderUp);
        else if (t === W) this.tile(c, r, r === 0 || c === 0 || r === ROWS - 1 || c === COLS - 1 ? MECH.dirt
          : isDarkBox(c, r) ? MECH.boxWallDark : MECH.boxWall);
      }
    }
    // Shelf of manuals and the odd holiday box along the aisles.
    for (const [c, r] of [[8, 1], [12, 5], [20, 9], [6, 13], [24, 13], [10, 15]]) {
      if (MAP[r][c] === W) this.tile(c, r, MECH.manualShelf);
    }
    for (const [c, r] of [[12, 9], [13, 9], [14, 9], [22, 11], [5, 11]]) {
      if (MAP[r][c] === W) this.tile(c, r, MECH.xmasBox);
    }
    addPixelText(this, 19 * TILE, 15 * TILE + 5, "THE BOX ROOM", 6).setTint(0xfacc15).setDepth(5);
  }

  private placeProps(): void {
    this.tile(BULB[0], BULB[1], MECH.bulb);
    this.tile(IMPORTANT_BOX[0], IMPORTANT_BOX[1], MECH.importantBox);
    this.tile(HOSE_REEL[0], HOSE_REEL[1], MECH.hoseReel);
  }

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.kit.isBlocked(col, row)) return false;
    const t = MAP[row][col];
    return t === F || t === X;
  }

  private onLand(col: number, row: number): void {
    if (MAP[row][col] === X) {
      this.kit.goto("MechanicalRoomScene", "archive");
      return;
    }
    this.kit.onStep();
  }
}
