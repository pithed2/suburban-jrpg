/**
 * RoofScene: tower dungeon for quest 4 (Clean the Gutters).
 * ─────────────────────────────────────────────────────────────────────────
 * Climbed from the bottom. Level 1: the eaves (wasps). Level 2: the gutters,
 * with a gutter run down to the Downspout boss room in the bottom right
 * corner. Level 3 (deep zone): the chimney peak, where Dave's son's drone is.
 *
 * Four leaf piles block the gutters until Dad scoops them with Dave's Gutter
 * Scoop; the Hydra will not fight until all four are gone.
 *
 * This file only draws the map and handles exits. Hotspots, encounters and
 * quest beats live in src/data/areas/roof.json.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { GUTTER } from "../game/gutterTiles";
import { C, F, GUTTERS, GUTTERS_DOWN, LADDERS, MAP, RIDGE, SPAWN, W, X } from "../game/maps/roof";
import { addPixelText } from "../game/uiText";

const TILE = 16;
const ROWS = MAP.length;
const COLS = MAP[0].length;
const HYDRA: [number, number] = [34, 40];
const DRONE: [number, number] = [33, 3];
/** Leaf piles that block the gutters until Dad scoops them (roof.json `leaves:*` door hotspots). */
const LEAF_PILES: Array<[string, number, number]> = [
  ["leaves:gutter-west", 14, 20],
  ["leaves:gutter-east", 26, 20],
  ["leaves:downspout", 33, 29],
  ["leaves:eave", 16, 40],
];

export class RoofScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private hydra!: Phaser.GameObjects.Image;
  private drone!: Phaser.GameObjects.Image;
  private leaves: Array<{ id: string; image: Phaser.GameObjects.Image }> = [];

  constructor() { super("RoofScene"); }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "roof",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => this.syncSprites(),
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
      (c, r) => this.kit.bump(c, r),
    );
  }

  private tile(col: number, row: number, frame: number): Phaser.GameObjects.Image {
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "gutter-tiles", frame);
  }

  private drawTiles(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = MAP[r][c];
        if (t === F) this.tile(c, r, (c * 7 + r * 5) % 13 === 0 ? GUTTER.shinglesMoss : GUTTER.shingles);
        else if (t === X) this.tile(c, r, GUTTER.roofLadder);
        else if (t === C) this.tile(c, r, r === 4 ? GUTTER.chimneyTop : GUTTER.brick);
        else if (t === W) this.tile(c, r, MAP[r - 1]?.[c] === F ? GUTTER.skyEdge : GUTTER.sky);
      }
    }
    for (const [c, r] of GUTTERS) this.tile(c, r, GUTTER.gutter);
    for (const [c, r] of GUTTERS_DOWN) this.tile(c, r, GUTTER.gutter).setAngle(90);
    for (const [c, r] of RIDGE) this.tile(c, r, GUTTER.ridge);
    for (const [c, r] of LADDERS) this.tile(c, r, GUTTER.roofLadder);
    // Level markers.
    addPixelText(this, 2 * TILE, 37 * TILE + 6, "EAVES", 6).setTint(0xfacc15);
    addPixelText(this, 3 * TILE, 16 * TILE + 6, "GUTTERS", 6).setTint(0xfacc15);
    addPixelText(this, 3 * TILE, 7 * TILE + 6, "CHIMNEY PEAK", 6).setTint(0xfacc15);
    addPixelText(this, 30 * TILE, 36 * TILE + 6, "DOWNSPOUT", 6).setTint(0xfacc15);
  }

  private placeProps(): void {
    this.tile(24, 36, GUTTER.waspNest);
    this.tile(4, 2, GUTTER.dormer);
    this.tile(31, 9, GUTTER.dish);
    this.tile(25, 7, GUTTER.vent);
    this.tile(20, 16, GUTTER.vent);
    this.tile(HYDRA[0], HYDRA[1] + 1, GUTTER.downspoutHole);
    this.leaves = LEAF_PILES.map(([id, c, r]) => ({ id, image: this.tile(c, r, GUTTER.leafPile) }));
    this.drone = this.tile(DRONE[0], DRONE[1], GUTTER.drone);
    // Boss on the field: Andy's 16x16 map sprite at native size.
    // 32x32 sprite on a 16 px tile: feet on the tile's bottom edge, body rises above it.
    this.hydra = this.add.image(HYDRA[0] * TILE + TILE / 2, (HYDRA[1] + 1) * TILE, "downspout-hydra-world").setOrigin(0.5, 1);
  }

  private syncSprites(): void {
    const flags = this.kit.state.flags;
    this.hydra?.setVisible(!flags.hydraDefeated);
    this.drone?.setVisible(!flags.foundDrone);
    for (const pile of this.leaves) pile.image.setVisible(this.kit.isDoorLocked(pile.id));
  }

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.kit.isBlocked(col, row)) return false;
    const t = MAP[row][col];
    return t === F || t === X;
  }

  private onLand(col: number, row: number): void {
    if (MAP[row][col] === X) {
      this.kit.goto("FrontYardScene", "roof");
      return;
    }
    this.kit.onStep();
  }
}
