/**
 * TunnelScene: dungeon for quest 3 (Reclaim the Lawn).
 * ─────────────────────────────────────────────────────────────────────────
 * Three depths under the lawn. Depth 1: root cellar and storeroom. Depth 2:
 * sprinkler junction, flooded line and the irrigation vault (Biscuit the cat).
 * Depth 3 (deep zone): grub gallery and the Mole King's throne room.
 *
 * This file only draws the map and handles exits. Hotspots, encounters and
 * quest beats live in src/data/areas/tunnels.json.
 */

import Phaser from "phaser";
import { setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF } from "../game/characterDefs";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { LAWN } from "../game/lawnTiles";
import { A, F, MAP, ORNAMENTS, SPAWN, W, X } from "../game/maps/tunnels";
import { addPixelText } from "../game/uiText";
import { Wanderer, type WanderBody } from "../game/Wanderer";

const TILE = 16;
const ROWS = MAP.length;
const COLS = MAP[0].length;

const BURROWS: Array<{ flag: string; col: number; row: number }> = [
  { flag: "burrowPlugged1", col: 30, row: 3 },
  { flag: "burrowPlugged2", col: 39, row: 14 },
  { flag: "burrowPlugged3", col: 45, row: 32 },
];
const BISCUIT: [number, number] = [11, 25];
// Biscuit paces his side of the flooded pipe: [minCol, minRow, maxCol, maxRow].
// Row 27 (the walkway under the pipe) and col 9 stay clear for Dad.
const BISCUIT_BOX: [number, number, number, number] = [10, 24, 12, 26];
const KING: [number, number] = [13, 31];

export class TunnelScene extends Phaser.Scene {
  private mover!: GridMover;
  private kit!: FieldKit;
  private burrowSprites: Phaser.GameObjects.Image[] = [];
  private catSprite!: Phaser.GameObjects.Sprite;
  private biscuit!: Wanderer;
  private kingSprite!: Phaser.GameObjects.Image;

  constructor() { super("TunnelScene"); }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "tunnels",
      mover: () => this.mover,
      statsPanel: true,
      onRefresh: () => this.syncSprites(),
      hotspotAt: (id) => (id === "biscuit" ? this.biscuit.tile : undefined),
      onHotspot: (id) => {
        if (id === "biscuit") this.biscuit.faceToward(this.mover.col, this.mover.row);
        return false;
      },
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
    const free = this.kit.update(delta);
    this.biscuit.update(delta, free && this.kit.isIdle);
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
        if (t === W) {
          // Only draw walls that touch floor; the rest stays dark.
          const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => MAP[r + dr]?.[c + dc] !== undefined && MAP[r + dr][c + dc] !== W);
          if (edge) this.tile(c, r, (c * 5 + r * 3) % 7 === 0 ? LAWN.roots : LAWN.tunnelWall);
        } else if (t === X) {
          this.tile(c, r, LAWN.ladder);
        } else if (t === A) {
          this.tile(c, r, LAWN.water);
        } else if (t === F) {
          this.tile(c, r, LAWN.tunnelFloor);
        }
      }
    }
    // Depth markers.
    addPixelText(this, 12 * TILE, 14 * TILE - 10, "DEPTH 2", 6).setTint(0xfacc15);
    addPixelText(this, 32 * TILE, 31 * TILE - 10, "DEPTH 3", 6).setTint(0xfacc15);
  }

  private placeProps(): void {
    this.burrowSprites = BURROWS.map(({ col, row }) => this.tile(col, row, LAWN.burrow));
    for (const [c, r] of ORNAMENTS) this.tile(c, r, LAWN.gnome);
    // Biscuit: Andy's 2-frame idle (32x16). Long still, short tail flick.
    if (!this.anims.exists("biscuit-idle")) {
      this.anims.create({
        key: "biscuit-idle",
        frames: [
          { key: "biscuit-idle", frame: 0, duration: 1400 },
          { key: "biscuit-idle", frame: 1, duration: 260 },
        ],
        repeat: -1,
      });
    }
    this.catSprite = this.add.sprite(0, 0, "biscuit-idle", 0).play("biscuit-idle");
    this.biscuit = new Wanderer(this, this.catBody(), {
      home: BISCUIT,
      box: BISCUIT_BOX,
      pauseMs: [1200, 3600],
      canStand: (c, r) => MAP[r]?.[c] === F,
      player: () => this.mover,
    });
    this.kingSprite = this.add.image(KING[0] * TILE + TILE / 2, KING[1] * TILE + TILE / 2, "mole-king")
      .setDisplaySize(24, 24);
    addPixelText(this, (KING[0] - 2) * TILE, (KING[1] - 2) * TILE + 6, "THRONE ROOM", 6).setTint(0xfacc15);
  }

  /** Biscuit's art is a sitting cat facing right: flip for left, hop to walk. */
  private catBody(): WanderBody {
    const cat = this.catSprite;
    const turn = (dir: string) => {
      if (dir === "left") cat.setFlipX(true);
      if (dir === "right") cat.setFlipX(false);
    };
    return {
      sprite: cat,
      walk: (dir) => {
        turn(dir);
        cat.setOrigin(0.5, 0.62); // a little hop off the floor mid-step
      },
      stop: () => cat.setOrigin(0.5, 0.5),
      face: turn,
    };
  }

  private syncSprites(): void {
    const flags = this.kit.state.flags;
    BURROWS.forEach(({ flag }, i) => this.burrowSprites[i]?.setFrame(flags[flag] ? LAWN.plugged : LAWN.burrow));
    this.catSprite?.setVisible(!flags.foundBiscuit);
    this.biscuit?.setEnabled(!flags.foundBiscuit);
    this.kingSprite?.setVisible(!flags.moleKingDefeated);
  }

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.kit.isBlocked(col, row)) return false;
    const t = MAP[row][col];
    return t === F || t === X;
  }

  private onLand(col: number, row: number): void {
    if (MAP[row][col] === X) {
      this.kit.goto("BackyardScene", "tunnels");
      return;
    }
    this.kit.onStep();
  }
}
