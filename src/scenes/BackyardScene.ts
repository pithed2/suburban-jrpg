/**
 * BackyardScene: overworld for quest 3 (Reclaim the Lawn).
 * ─────────────────────────────────────────────────────────────────────────
 * Fenced lawn behind the house. Back door to the kitchen (top), Dad's shed
 * (rest point), Mrs. Okafor at the east fence (side quest), and the big hole
 * down to the Mole Tunnels.
 *
 * This file only draws the map and handles exits. Hotspots, encounters and
 * quest beats live in src/data/areas/backyard.json.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF, OKAFOR_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { LAWN } from "../game/lawnTiles";
import { COLS, F, H, MAP, MOLEHILLS, PATH_TILES, ROWS, S, SPAWNS, T, W, X } from "../game/maps/backyard";
import { addPixelText } from "../game/uiText";
import { characterBody, Wanderer } from "../game/Wanderer";

const TILE = 16;
const OKAFOR: [number, number] = [33, 11];
// Mrs. Okafor potters along the east fence: [minCol, minRow, maxCol, maxRow].
// Far from the back door, the shed and the dirt path to the tunnel hole.
const OKAFOR_BOX: [number, number, number, number] = [30, 8, 34, 14];

type BackyardSpawn = keyof typeof SPAWNS;

export class BackyardScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private spawn: BackyardSpawn = "house";
  private molehills: Phaser.GameObjects.Image[] = [];
  private okafor!: Wanderer;

  constructor() { super("BackyardScene"); }

  init(data?: { spawn?: BackyardSpawn }): void {
    this.spawn = data?.spawn && data.spawn in SPAWNS ? data.spawn : "house";
  }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "backyard",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => this.syncMolehills(),
      hotspotAt: (id) => (id === "okafor" ? this.okafor.tile : undefined),
      onHotspot: (id) => {
        if (id === "okafor") this.okafor.faceToward(this.mover.col, this.mover.row);
        return false;
      },
    });

    this.drawTiles();
    this.placeDecorations();
    this.placeCharacters();
    this.kit.create();

    setFieldBounds(this.cameras.main, COLS * TILE, ROWS * TILE);
    this.cameras.main.startFollow(this.mover.phaserSprite, true, 0.1, 0.1);

    this.kit.enter();
  }

  update(_time: number, delta: number): void {
    const free = this.kit.update(delta);
    this.okafor.update(delta, free && this.kit.isIdle);
    if (!free) return;
    this.mover.update(
      this.kit.cursors,
      delta,
      (c, r) => this.canWalkTo(c, r),
      (c, r) => this.onLand(c, r),
    );
  }

  private tile(col: number, row: number, frame: number): Phaser.GameObjects.Image {
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "lawn-tiles", frame);
  }

  private drawTiles(): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = MAP[r][c];
        if (t === F) this.tile(c, r, (c * 7 + r * 13) % 11 === 0 ? LAWN.flowers : LAWN.grass);
        else if (t === W) this.tile(c, r, LAWN.fence);
        else if (t === H) this.tile(c, r, LAWN.siding);
        else if (t === X) this.tile(c, r, LAWN.door);
        else if (t === S) this.tile(c, r, LAWN.shed);
        else if (t === T) this.tile(c, r, LAWN.bigHole);
      }
    }
    for (const [c, r] of PATH_TILES) this.tile(c, r, LAWN.path);
  }

  private placeDecorations(): void {
    this.tile(5, 5, LAWN.door);
    addPixelText(this, 4 * TILE + 2, 1 * TILE + 6, "SHED", 6).setTint(0xfacc15);
    this.tile(29, 3, LAWN.gnome);
    this.tile(15, 16, LAWN.sign);
    addPixelText(this, 15 * TILE + 4, 18 * TILE + 2, "MOLE TUNNELS", 6).setTint(0xfacc15);
    this.molehills = MOLEHILLS.map(([c, r]) => this.tile(c, r, LAWN.molehill));
  }

  private syncMolehills(): void {
    const flat = Boolean(this.kit.state.flags.moleKingDefeated);
    for (const hill of this.molehills) hill.setVisible(!flat);
  }

  private placeCharacters(): void {
    this.okafor = new Wanderer(this, characterBody(new CharacterSprite(this, 0, 0, OKAFOR_DEF)), {
      home: OKAFOR,
      box: OKAFOR_BOX,
      restFacing: "left",
      canStand: (c, r) => MAP[r]?.[c] === F && !this.kit.isBlocked(c, r),
      player: () => this.mover,
    });
    const [col, row] = SPAWNS[this.spawn];
    this.mover = new GridMover(this, new CharacterSprite(this, 0, 0, DAD_DEF), TILE, col, row);
  }

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.okafor.occupies(col, row)) return false;
    if (this.kit.isBlocked(col, row)) return false;
    const t = MAP[row][col];
    return t === F || t === X || t === T;
  }

  private onLand(col: number, row: number): void {
    const t = MAP[row][col];
    if (t === X) {
      this.kit.goto("NeighborhoodScene", "backyard");
      return;
    }
    if (t === T) {
      this.kit.goto("TunnelScene");
      return;
    }
    this.kit.onStep();
  }
}
