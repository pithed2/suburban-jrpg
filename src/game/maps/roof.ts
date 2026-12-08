/**
 * Tile map for the roof (quest 4), an NES-style tower climbed from the bottom.
 * Phaser-free so `npm run check` can walk it.
 *
 *   rows 29-43  level 1, the eaves (wasps). Ladder down to the yard at the bottom.
 *   rows 13-28  level 2, the gutters. A gutter run on the right leads down to
 *               the Downspout boss room in the bottom right corner.
 *   rows 0-12   level 3, the chimney peak (deep zone, the drone).
 */
import { growMap } from "../mapBuild";

export const W = 1; // open air (solid, drawn as rainy sky)
export const F = 2; // shingles (walkable)
export const X = 3; // ladder down to the front yard
export const C = 4; // chimney (solid)

export const SPAWN = [5, 42] as const;

/** Encounter regions per level, [col0, row0, col1, row1]. The boss run has none. */
export const LEVELS = {
  peak: [[0, 0, 39, 12]] as Array<[number, number, number, number]>,
  gutters: [[0, 13, 35, 23], [0, 24, 12, 28]] as Array<[number, number, number, number]>,
  eaves: [[0, 29, 26, 43]] as Array<[number, number, number, number]>,
};

/** Drawn-only overlays on floor tiles. */
export const GUTTERS: Array<[number, number]> = [];
/** The gutter run down to the boss, drawn turned on its side. */
export const GUTTERS_DOWN: Array<[number, number]> = [];
export const RIDGE: Array<[number, number]> = [];
export const LADDERS: Array<[number, number]> = [];

const carved = growMap([], 40, 44, W, F, ({ room, h, v }) => {
  // Level 3: chimney peak
  room(2, 2, 7, 5);      // dormer top (dead end)
  v(5, 6, 7);
  room(3, 8, 11, 11);    // ridge landing
  h(9, 12, 22);          // ridge cap walk
  room(23, 2, 34, 11);   // chimney peak
  // Level 2: gutters
  v(7, 12, 16);          // ladder up to the peak
  room(3, 17, 11, 22);   // dormer landing
  h(20, 12, 30);         // gutter run
  room(18, 15, 27, 18);  // roof valley
  v(22, 19, 19);
  room(31, 17, 35, 23);  // downspout corner
  v(33, 24, 36);         // down the gutter to the boss
  room(30, 37, 37, 42);  // the Downspout
  // Level 1: eaves
  v(9, 23, 37);          // long ladder between the eaves and the gutters
  room(2, 38, 12, 42);   // eaves landing
  h(40, 13, 18);         // eave walk
  room(19, 34, 26, 41);  // wasp corner
});

carved[43][5] = X;
for (let r = 4; r <= 6; r++) for (let c = 27; c <= 29; c++) carved[r][c] = C;

for (let c = 12; c <= 30; c++) GUTTERS.push([c, 20]);
for (let r = 24; r <= 36; r++) GUTTERS_DOWN.push([33, r]);
for (let c = 13; c <= 18; c++) GUTTERS.push([c, 40]);
for (let c = 12; c <= 22; c++) RIDGE.push([c, 9]);
for (let r = 12; r <= 16; r++) LADDERS.push([7, r]);
for (let r = 26; r <= 32; r++) LADDERS.push([9, r]);

export const MAP: number[][] = carved;
