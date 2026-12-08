/**
 * Tile map for Dave's garage (quest 4, short dungeon). Phaser-free so
 * `npm run check` can walk it.
 *
 * Dad comes in through the big door at the bottom. The garage is deeper than
 * it looks from outside, and every aisle is Dave's things, or things Dave
 * borrowed. The extension ladder hangs on the back wall (top left).
 */
import { growMap } from "../mapBuild";

export const W = 1; // shelving, boxes, wall (solid)
export const F = 2; // concrete
export const X = 3; // garage door, back out to the front yard

export const SPAWN = [12, 18] as const;

/** Drawn-only clutter on solid tiles: [col, row, frame name]. */
export const CLUTTER: Array<[number, number, "shelf" | "boxes" | "workbench" | "tarp" | "bike"]> = [];

const carved = growMap([], 26, 20, W, F, ({ room, h, v }) => {
  room(9, 15, 16, 18);   // bay by the door
  h(14, 3, 22);          // front aisle
  v(3, 8, 13);           // west aisle
  v(22, 8, 13);          // east aisle
  h(7, 3, 22);           // back aisle
  room(10, 9, 15, 11);   // workbench pocket in the middle
  v(12, 12, 13);
  room(2, 2, 7, 6);      // ladder corner (back wall)
  room(18, 2, 24, 5);    // Dave's "borrowed" corner
  v(21, 6, 6);
});

for (const c of [12, 13]) carved[19][c] = X;

export const MAP: number[][] = carved;

// Clutter on the walls between aisles, for the look.
for (let c = 5; c <= 20; c += 3) CLUTTER.push([c, 8, "shelf"], [c, 13, "boxes"]);
CLUTTER.push([5, 12, "bike"], [19, 11, "tarp"], [9, 3, "shelf"], [16, 3, "shelf"]);
