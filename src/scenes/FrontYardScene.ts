/**
 * FrontYardScene: overworld for quest 4 (Clean the Gutters).
 * ─────────────────────────────────────────────────────────────────────────
 * Our house on the left (front door, the ladder spot, the overflowing
 * downspout), Dave's house on the right (his garage, Dave, his son), the car
 * in our driveway (drives to Dome Hepot) and the street at the bottom.
 *
 * This file only draws the map and handles exits. Hotspots, encounters and
 * quest beats live in src/data/areas/frontyard.json.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF, DAVE_DEF, DAVE_SON_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { GUTTER } from "../game/gutterTiles";
import {
  C, CAR, COLS, D, DAVE_DOOR, DRIVEWAY, F, FRONT_DOOR, G, HEDGE, L, LADDER_SPOT, MAP, ROWS, SIDEWALK, SPAWNS, WATERFALL,
} from "../game/maps/frontyard";
import { addPixelText } from "../game/uiText";
import { characterBody, Wanderer } from "../game/Wanderer";

const TILE = 16;
const DAVE: [number, number] = [25, 8];
// Dave paces his driveway: [minCol, minRow, maxCol, maxRow]. The tile in
// front of his garage door (27, 6) stays clear so Dad can always get in.
const DAVE_BOX: [number, number, number, number] = [24, 8, 25, 12];
const SON: [number, number] = [31, 9];

type FrontYardSpawn = keyof typeof SPAWNS;

export class FrontYardScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private spawn: FrontYardSpawn = "house";
  private dave!: Wanderer;
  private son!: CharacterSprite;
  private waterfall: Phaser.GameObjects.Image[] = [];
  private ladder!: Phaser.GameObjects.Image;

  constructor() { super("FrontYardScene"); }

  init(data?: { spawn?: FrontYardSpawn }): void {
    this.spawn = data?.spawn && data.spawn in SPAWNS ? data.spawn : "house";
  }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "frontyard",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => this.syncProps(),
      hotspotAt: (id) => (id === "dave" ? this.dave.tile : undefined),
      onHotspot: (id) => {
        if (id === "dave") this.dave.faceToward(this.mover.col, this.mover.row);
        if (id === "son") this.son.face(this.mover.col < SON[0] ? "left" : "right");
        return false;
      },
    });

    this.drawTiles();
    this.placeProps();
    this.placeCharacters();
    this.kit.create();

    setFieldBounds(this.cameras.main, COLS * TILE, ROWS * TILE);
    this.cameras.main.startFollow(this.mover.phaserSprite, true, 0.1, 0.1);

    this.kit.enter();
  }

  update(_time: number, delta: number): void {
    const free = this.kit.update(delta);
    this.dave.update(delta, free && this.kit.isIdle);
    if (!free) return;
    this.mover.update(
      this.kit.cursors,
      delta,
      (c, r) => this.canWalkTo(c, r),
      () => this.kit.onStep(),
      (c, r) => this.onBump(c, r),
    );
  }

  private tile(col: number, row: number, frame: number): Phaser.GameObjects.Image {
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "gutter-tiles", frame);
  }

  private drawTiles(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ours = c <= 20;
        if (r <= 1) this.tile(c, r, c === 21 || c === 22 ? GUTTER.sky : GUTTER.roofEdge);
        else if (r <= 5) {
          if (c === 21 || c === 22) this.tile(c, r, GUTTER.hedge);
          else this.tile(c, r, ours ? GUTTER.siding : GUTTER.daveSiding);
        } else if (r === 16) this.tile(c, r, GUTTER.sidewalk);
        else if (r >= 17) this.tile(c, r, r === 18 ? GUTTER.roadLine : GUTTER.road);
        else this.tile(c, r, (c * 7 + r * 13) % 9 === 0 ? GUTTER.wetGrass : GUTTER.grass);
      }
    }
    for (const [c, r] of SIDEWALK) this.tile(c, r, GUTTER.sidewalk);
    for (const [c, r] of DRIVEWAY) this.tile(c, r, GUTTER.driveway);
    for (const [c, r] of HEDGE) this.tile(c, r, GUTTER.hedge);
    // Our house front.
    for (const c of [4, 11]) this.tile(c, 4, GUTTER.window);
    this.tile(FRONT_DOOR[0], FRONT_DOOR[1], GUTTER.frontDoor);
    for (let r = 2; r <= 5; r++) this.tile(19, r, GUTTER.downspout);
    for (let c = 12; c <= 18; c++) if (c !== 15) this.tile(c, 6, GUTTER.flowerbed);
    // Dave's house front.
    for (const [c, r] of DAVE_DOOR) this.tile(c, r, GUTTER.daveGarageDoor);
    this.tile(32, 4, GUTTER.window);
    this.tile(6, 15, GUTTER.mailbox);
    for (const [c, r] of [[13, 11], [30, 14], [17, 9]]) this.tile(c, r, GUTTER.puddle);
    addPixelText(this, 25 * TILE, 0 * TILE + 5, "DAVE'S", 6).setTint(0xfacc15);
  }

  private placeProps(): void {
    this.waterfall = WATERFALL.map(([c, r]) => this.tile(c, r, GUTTER.waterfall));
    this.ladder = this.tile(LADDER_SPOT[0], LADDER_SPOT[1], GUTTER.ladderLeaning);
    // Andy's car sprite (32x16) across the two car tiles.
    this.add.image((CAR[0][0] + 1) * TILE, CAR[0][1] * TILE + TILE / 2, "car-cruiser");
  }

  private syncProps(): void {
    const flags = this.kit.state.flags;
    for (const fall of this.waterfall) fall.setVisible(!flags.guttersCleaned);
    this.ladder.setVisible(Boolean(flags.ladderPlaced));
  }

  private placeCharacters(): void {
    this.dave = new Wanderer(this, characterBody(new CharacterSprite(this, 0, 0, DAVE_DEF)), {
      home: DAVE,
      box: DAVE_BOX,
      restFacing: "down",
      canStand: (c, r) => MAP[r]?.[c] === F && !this.kit.isBlocked(c, r),
      player: () => this.mover,
    });
    this.son = new CharacterSprite(this, SON[0] * TILE + TILE / 2, SON[1] * TILE + TILE / 2, DAVE_SON_DEF);
    this.son.face("left");
    const [col, row] = SPAWNS[this.spawn];
    this.mover = new GridMover(this, new CharacterSprite(this, 0, 0, DAD_DEF), TILE, col, row);
  }

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.dave.occupies(col, row)) return false;
    if (col === SON[0] && row === SON[1]) return false;
    if (this.kit.isBlocked(col, row)) return false;
    if (!this.kit.state.flags.guttersCleaned && WATERFALL.some(([c, r]) => c === col && r === row)) return false;
    return MAP[row][col] === F;
  }

  private onBump(col: number, row: number): void {
    if (!this.kit.isIdle) return;
    const t = MAP[row]?.[col];
    if (t === D) this.kit.goto("NeighborhoodScene", "frontyard");
    else if (t === L) void this.kit.run("ladder");
    else if (t === G) void this.kit.run("dave-garage");
    else if (t === C) void this.kit.run("car");
  }
}
