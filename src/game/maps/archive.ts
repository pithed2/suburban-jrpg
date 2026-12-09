/**
 * Tile map for the Crawlspace Archive (quest 5 side quest). Aisles between
 * stacks of the last owner's boxes. Phaser-free so `npm run check` can walk it.
 *
 *   Entry ladder top left (X, back up to the Mechanical Room).
 *   Four aisles that snake down, with two shortcuts.
 *   The box room bottom right: the "IMPORTANT" box (the Owner's Manual) and,
 *   in a nook off its east wall, the Box of Cords (optional mini-boss) in front of a chest.
 */
import { growMap } from "../mapBuild";

export const W = 1; // box stacks (solid)
export const F = 2; // plywood (walkable)
export const X = 3; // ladder up to the Mechanical Room

export const SPAWN = [2, 1] as const;

export const IMPORTANT_BOX: [number, number] = [21, 19];
export const CORDS: [number, number] = [27, 18];
/** The chest the Box of Cords sits in front of. */
export const CORD_CHEST: [number, number] = [28, 18];
export const BULB: [number, number] = [4, 1];

/** Second box frame (darker boxes) on these wall tiles, for variety. */
export const isDarkBox = (col: number, row: number) => (col * 5 + row * 3) % 7 === 0;

const carved = growMap([], 30, 22, W, F, ({ room, h, v }) => {
  room(1, 1, 6, 3);     // under the hatch
  h(2, 6, 27);          // aisle 1: kitchen appliances
  v(27, 2, 6);
  h(6, 3, 27);          // aisle 2: 1990s electronics
  v(15, 2, 6);          // shortcut
  v(3, 6, 10);
  h(10, 3, 27);         // aisle 3: holiday decorations
  room(9, 8, 11, 9);    // pocket
  v(27, 10, 14);
  h(14, 3, 27);         // aisle 4: lawn and garden
  v(15, 10, 14);        // shortcut
  room(22, 3, 25, 4);   // pocket
  v(3, 14, 19);
  h(19, 3, 18);         // bottom aisle into the box room
  room(19, 16, 26, 20); // the box room
});

carved[0][2] = X;
// The cords' nook: the cords on the first tile, their chest behind them.
carved[CORDS[1]][CORDS[0]] = F;
carved[CORD_CHEST[1]][CORD_CHEST[0]] = F;

export const MAP: number[][] = carved;
