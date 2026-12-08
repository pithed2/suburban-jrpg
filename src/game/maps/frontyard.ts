/**
 * Tile map for the front yard (quest 4). Phaser-free so `npm run check` can
 * test that every hotspot sits on reachable floor.
 *
 *   rows 0-1   roofs (ours left, Dave's right)
 *   rows 2-5   house fronts: our front door, the ladder spot, Dave's garage door
 *   rows 6-15  lawns, driveways, the hedge between the houses
 *   row 16     sidewalk, rows 17-19 street (solid)
 */
export const W = 1; // solid scenery (walls, hedge, street)
export const F = 2; // grass, paths and driveways (walkable)
export const X = 3; // unused exit marker (kept for the map check)
export const D = 4; // our front door (bump: into the house)
export const L = 5; // the ladder spot on our wall (bump: ladder event)
export const G = 6; // Dave's garage door (bump: garage event)
export const C = 7; // the car (bump: drive to Dome Hepot)

export const COLS = 36;
export const ROWS = 20;

export const FRONT_DOOR: [number, number] = [8, 5];
export const LADDER_SPOT: [number, number] = [15, 5];
export const DAVE_DOOR: Array<[number, number]> = [[26, 5], [27, 5], [28, 5]];
export const CAR: Array<[number, number]> = [[3, 10], [4, 10]];
/** The overflow pouring onto the front step (solid until the gutters are clean). */
export const WATERFALL: Array<[number, number]> = [[9, 6], [10, 6]];

/** Spawn tiles by where Dad came from. */
export const SPAWNS = {
  house: [8, 6],
  roof: [15, 6],
  davesgarage: [27, 6],
  car: [5, 11],
} as const;

/** Drawn-only paths. */
export const SIDEWALK: Array<[number, number]> = [];
export const DRIVEWAY: Array<[number, number]> = [];
for (let c = 1; c <= 34; c++) SIDEWALK.push([c, 16]);
for (let r = 7; r <= 15; r++) SIDEWALK.push([8, r]);
for (let r = 6; r <= 15; r++) for (const c of [2, 3, 4, 5, 26, 27, 28]) DRIVEWAY.push([c, r]);

export const HEDGE: Array<[number, number]> = [];
for (let r = 6; r <= 12; r++) HEDGE.push([21, r], [22, r]);

function build(): number[][] {
  const map = Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c): number => {
      if (r <= 5) return W;
      if (r >= 17 || c === 0 || c === COLS - 1) return W;
      return F;
    }));
  map[FRONT_DOOR[1]][FRONT_DOOR[0]] = D;
  map[LADDER_SPOT[1]][LADDER_SPOT[0]] = L;
  for (const [c, r] of DAVE_DOOR) map[r][c] = G;
  for (const [c, r] of CAR) map[r][c] = C;
  for (const [c, r] of HEDGE) map[r][c] = W;
  map[15][6] = W; // mailbox
  return map;
}

export const MAP: number[][] = build();
