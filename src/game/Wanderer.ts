/**
 * Wanderer: an NPC that drifts around a small box of tiles.
 * ─────────────────────────────────────────────────────────────────────────────
 * Dragon Warrior townsfolk style: wait a few seconds, take one step in a random
 * direction, wait again. The NPC only steps onto tiles that are inside its box,
 * that the scene says are floor, and that Dad is not standing on (or stepping
 * onto). The NPC's tile counts as occupied the moment a step starts, so Dad can
 * never walk into it, and it never walks into Dad.
 *
 * Keep doors, stairs and respawn tiles out of the box. The wanderer does not
 * know about them.
 *
 * Usage in a scene:
 *   create():  this.wife = new Wanderer(this, body, { home: [7, 6], box: [4, 4, 8, 7], ... });
 *   update():  this.wife.update(delta, this.kit.isIdle);   // before the kit gate
 *   canWalkTo: if (this.wife.occupies(col, row)) return false;
 *   hotspots:  FieldKit option hotspotAt: (id) => id === "wife" ? this.wife.tile : undefined
 */
import Phaser from "phaser";
import type { CharacterSprite, Direction } from "./CharacterSprite";

const TILE = 16;
/** Same as GridMover, so NPCs walk at Dad's pace. */
const STEP_MS = 180;

/** What the wanderer moves. A CharacterSprite, or a plain sprite (Biscuit). */
export interface WanderBody {
  readonly sprite: Phaser.GameObjects.Sprite;
  walk(dir: Direction): void;
  stop(): void;
  face(dir: Direction): void;
}

export function characterBody(char: CharacterSprite): WanderBody {
  return {
    sprite: char.phaserSprite,
    walk: (dir) => char.walk(dir),
    stop: () => char.stop(),
    face: (dir) => char.face(dir),
  };
}

export interface WanderOptions {
  /** Start tile. */
  home: [number, number];
  /** Inclusive tile box [minCol, minRow, maxCol, maxRow] the NPC stays inside. */
  box: [number, number, number, number];
  /** Floor check from the scene (walls, furniture, solid hotspots). */
  canStand: (col: number, row: number) => boolean;
  /** Dad's tile. GridMover moves col/row at the start of a step. */
  player: () => { col: number; row: number };
  /** Pause between steps, ms. Default [1600, 4200]. */
  pauseMs?: [number, number];
  /** Facing at rest when not walking. */
  restFacing?: Direction;
}

const DIRS: Array<[Direction, number, number]> = [
  ["up", 0, -1],
  ["down", 0, 1],
  ["left", -1, 0],
  ["right", 1, 0],
];

export class Wanderer {
  private col: number;
  private row: number;
  private wait: number;
  private moving = false;
  private enabled = true;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly body: WanderBody,
    private readonly options: WanderOptions,
  ) {
    [this.col, this.row] = options.home;
    body.sprite.setPosition(this.col * TILE + TILE / 2, this.row * TILE + TILE / 2);
    if (options.restFacing) body.face(options.restFacing);
    this.wait = this.nextPause();
  }

  /** Tile the NPC stands on (or is stepping onto). */
  get tile(): { col: number; row: number } {
    return { col: this.col, row: this.row };
  }

  occupies(col: number, row: number): boolean {
    return this.enabled && col === this.col && row === this.row;
  }

  /** Stop wandering (e.g. the NPC is hidden). */
  setEnabled(on: boolean): void {
    this.enabled = on;
  }

  /**
   * Call every frame. `free` is false while a script or dialogue runs, so the
   * NPC holds still while someone is talking to it.
   */
  update(delta: number, free: boolean): void {
    if (!this.enabled || this.moving || !free) return;
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = this.nextPause();
    this.tryStep();
  }

  /** Turn toward a tile (Dad, when he talks to the NPC). */
  faceToward(col: number, row: number): void {
    if (this.moving) return;
    const dc = col - this.col;
    const dr = row - this.row;
    if (dc === 0 && dr === 0) return;
    const dir: Direction = Math.abs(dc) > Math.abs(dr)
      ? (dc < 0 ? "left" : "right")
      : (dr < 0 ? "up" : "down");
    this.body.face(dir);
  }

  private tryStep(): void {
    const options = Phaser.Utils.Array.Shuffle([...DIRS]);
    const [minCol, minRow, maxCol, maxRow] = this.options.box;
    const player = this.options.player();
    for (const [dir, dc, dr] of options) {
      const c = this.col + dc;
      const r = this.row + dr;
      if (c < minCol || c > maxCol || r < minRow || r > maxRow) continue;
      if (c === player.col && r === player.row) continue;
      if (!this.options.canStand(c, r)) continue;
      this.step(dir, c, r);
      return;
    }
  }

  private step(dir: Direction, col: number, row: number): void {
    this.col = col;
    this.row = row;
    this.moving = true;
    this.body.walk(dir);
    this.scene.tweens.add({
      targets: this.body.sprite,
      x: col * TILE + TILE / 2,
      y: row * TILE + TILE / 2,
      duration: STEP_MS,
      ease: "Linear",
      onComplete: () => {
        this.moving = false;
        this.body.stop();
      },
    });
  }

  private nextPause(): number {
    const [min, max] = this.options.pauseMs ?? [1600, 4200];
    return Phaser.Math.Between(min, max);
  }
}
