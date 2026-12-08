/**
 * DaveGarageScene: short dungeon for quest 4 (Clean the Gutters).
 * ─────────────────────────────────────────────────────────────────────────
 * Dave's garage, next door. Every aisle is Dave's stuff or stuff Dave
 * borrowed. Dad's extension ladder (borrowed 2019) hangs on the back wall.
 *
 * This file only draws the map and handles exits. Hotspots, encounters and
 * quest beats live in src/data/areas/davesgarage.json.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { GUTTER } from "../game/gutterTiles";
import { CLUTTER, F, MAP, SPAWN, W, X } from "../game/maps/davesgarage";
import { addPixelText } from "../game/uiText";

const TILE = 16;
const ROWS = MAP.length;
const COLS = MAP[0].length;
const LADDER_RACK: [number, number] = [3, 1];

export class DaveGarageScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private rack!: Phaser.GameObjects.Image;

  constructor() { super("DaveGarageScene"); }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "davesgarage",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => this.rack?.setFrame(this.kit.state.flags.hasLadder ? GUTTER.pegboard : GUTTER.ladderOnWall),
    });

    this.drawTiles();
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
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "gutter-tiles", frame);
  }

  private drawTiles(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = MAP[r][c];
        if (t === F) this.tile(c, r, (c * 5 + r * 3) % 11 === 0 ? GUTTER.oilStain : GUTTER.concrete);
        else if (t === X) this.tile(c, r, GUTTER.garageDoorInside);
        else if (t === W) {
          // Wall faces over floor read as pegboard; the rest is dark.
          this.tile(c, r, MAP[r + 1]?.[c] === F ? GUTTER.pegboard : GUTTER.wallTop);
        }
      }
    }
    for (const [c, r, frame] of CLUTTER) if (MAP[r]?.[c] === W) this.tile(c, r, GUTTER[frame]);
    this.rack = this.tile(LADDER_RACK[0], LADDER_RACK[1], GUTTER.ladderOnWall);
    this.tile(12, 10, GUTTER.workbench);
    addPixelText(this, 18 * TILE, 1 * TILE + 4, "BORROWED", 6).setTint(0xfacc15);
  }

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.kit.isBlocked(col, row)) return false;
    const t = MAP[row][col];
    return t === F || t === X;
  }

  private onLand(col: number, row: number): void {
    if (MAP[row][col] === X) {
      this.kit.goto("FrontYardScene", "davesgarage");
      return;
    }
    this.kit.onStep();
  }
}
