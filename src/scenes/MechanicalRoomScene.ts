/**
 * MechanicalRoomScene: dark maze for quest 5 (Bring Back Hot Water).
 * ─────────────────────────────────────────────────────────────────────────
 * Behind the basement's MECHANICAL door. Pipes, ducts, the furnace and, in
 * the bottom right alcove, the water heater (The Tank).
 *
 * The room is dark, like a Dragon Warrior cave without a torch. Dad sees
 * 1 tile around him; with the Headlamp he sees 3. Black squares cover every
 * other tile.
 *
 * This file only draws the map, the dark and the exits. Hotspots, encounters
 * and quest beats live in src/data/areas/mechanical.json.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF } from "../game/characterDefs";
import { hasItem } from "../game/engine/conditions";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { MECH } from "../game/mechanicalTiles";
import { A, F, MAP, SPAWNS, TANK, W, X } from "../game/maps/mechanical";

const TILE = 16;
const ROWS = MAP.length;
const COLS = MAP[0].length;
/** Sight radius in tiles, without and with the Headlamp. */
export const DARK_RADIUS = 1;
export const HEADLAMP_RADIUS = 3;

type MechSpawn = keyof typeof SPAWNS;

/** True when a tile at (dc, dr) from Dad is lit for this radius. */
export function litAt(dc: number, dr: number, radius: number): boolean {
  return dc * dc + dr * dr <= radius * radius + radius;
}

export class MechanicalRoomScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private spawn: MechSpawn = "basement";
  private dark: Phaser.GameObjects.Rectangle[][] = [];
  private lit: Array<[number, number]> = [];
  private litFrom = "";

  constructor() { super("MechanicalRoomScene"); }

  init(data?: { spawn?: MechSpawn }): void {
    this.spawn = data?.spawn && data.spawn in SPAWNS ? data.spawn : "basement";
  }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "mechanical",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => { this.litFrom = ""; },
    });

    this.drawTiles();
    this.placeProps();
    const [col, row] = SPAWNS[this.spawn];
    this.mover = new GridMover(this, new CharacterSprite(this, 0, 0, DAD_DEF), TILE, col, row);
    this.drawDark();
    this.kit.create();

    setFieldBounds(this.cameras.main, COLS * TILE, ROWS * TILE);
    this.cameras.main.setBackgroundColor("#000000");
    this.cameras.main.startFollow(this.mover.phaserSprite, true, 0.1, 0.1);

    this.updateLight();
    this.kit.enter();
  }

  update(_time: number, delta: number): void {
    const free = this.kit.update(delta);
    this.updateLight();
    if (!free) return;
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
        if (t === F) {
          const n = (c * 7 + r * 13) % 23;
          this.tile(c, r, n === 0 ? MECH.floorStain : n === 5 ? MECH.floorDrain : MECH.floor);
        } else if (t === X) this.tile(c, r, MECH.stairsUp);
        else if (t === A) this.tile(c, r, MECH.hatch);
        else if (t === W) {
          // A wall with floor below shows its face: a copper pipe, a duct or a vertical pipe.
          const face = MAP[r + 1]?.[c] === F;
          const n = (c * 5 + r * 3) % 11;
          this.tile(c, r, !face ? MECH.wall : n === 0 ? MECH.duct : n === 4 ? MECH.wallVPipe : MECH.wallPipe);
        }
      }
    }
  }

  private placeProps(): void {
    this.tile(33, 1, MECH.furnace);
    this.tile(18, 8, MECH.gauge);
    this.tile(TANK[0], TANK[1] + 1, MECH.valve); // the drain valve, below the Tank
    for (const [c, r] of [[7, 3], [25, 15], [10, 27], [30, 30], [19, 11]]) this.tile(c, r, MECH.puddle);
    // The Tank on the field: 32x32 sprite, feet on its tile, body above it.
    // PLACEHOLDER until Andy's the_tank_world.png lands (see BootScene).
    this.add.image(TANK[0] * TILE + TILE / 2, (TANK[1] + 1) * TILE, "the-tank-world").setOrigin(0.5, 1);
  }

  /** One black square per tile, above the map and below the UI. */
  private drawDark(): void {
    this.dark = MAP.map((row, r) => row.map((_, c) =>
      this.add.rectangle(c * TILE, r * TILE, TILE, TILE, 0x000000).setOrigin(0, 0).setDepth(40)));
  }

  private get radius(): number {
    return hasItem(this.kit.state, "headlamp") ? HEADLAMP_RADIUS : DARK_RADIUS;
  }

  /** Shows the tiles around Dad. Runs when he reaches a new tile or the Headlamp changes. */
  private updateLight(): void {
    if (!this.kit.state) return;
    const radius = this.radius;
    const key = `${this.mover.col},${this.mover.row},${radius}`;
    if (key === this.litFrom) return;
    this.litFrom = key;
    for (const [c, r] of this.lit) this.dark[r][c].setVisible(true);
    this.lit = [];
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const c = this.mover.col + dc;
        const r = this.mover.row + dr;
        if (!this.dark[r]?.[c] || !litAt(dc, dr, radius)) continue;
        this.dark[r][c].setVisible(false);
        this.lit.push([c, r]);
      }
    }
  }

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.kit.isBlocked(col, row)) return false;
    const t = MAP[row][col];
    return t === F || t === X || t === A;
  }

  private onLand(col: number, row: number): void {
    const t = MAP[row][col];
    if (t === X) {
      this.kit.goto("BasementScene", "mechanical");
      return;
    }
    if (t === A) {
      this.kit.goto("ArchiveScene", "mechanical");
      return;
    }
    this.kit.onStep();
  }
}
