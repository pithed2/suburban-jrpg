/**
 * Tile map for the Mechanical Room (quest 5), a dark NES-style maze behind the
 * basement's MECHANICAL door. Phaser-free so `npm run check` can walk it.
 * Made once by a seeded maze generator, then frozen here so coordinates stay put.
 *
 *   rows 0-19   the pipe maze. Entry from the basement at the top left (X).
 *               Furnace room top right, with the hatch to the Crawlspace
 *               Archive in its east wall (A). Gauge room in the middle.
 *   rows 21-31, cols 1-19   deep zone (Anode Rod Wyrms), door at 3,20.
 *   rows 21-31, cols 21-37  the way to the Tank, door at 23,20. The Tank's
 *               alcove is the bottom right room.
 *
 * Without the Headlamp Dad sees 1 tile around him. With it, 3.
 */
export const W = 1; // wall (cinder block and pipes)
export const F = 2; // floor
export const X = 3; // stairs up to the basement
export const A = 4; // hatch to the Crawlspace Archive

export const SPAWNS = {
  basement: [3, 1],
  archive: [37, 3],
} as const;

export const TANK: [number, number] = [34, 27];

/** Encounter regions, [col0, row0, col1, row1]. */
export const ZONES = {
  maze: [[0, 0, 38, 20]] as Array<[number, number, number, number]>,
  deep: [[0, 21, 19, 32]] as Array<[number, number, number, number]>,
  tankSide: [[21, 21, 28, 32]] as Array<[number, number, number, number]>,
};

const ROWS = [
  "###X###################################",
  "#...........#...............#.........#",
  "#.....#####.#.#######.#######.........#",
  "#...........#...#.....................#",
  "#.#.###.#######.#.#.#.#######.........#",
  "#.#...#...........#.#.#...............#",
  "#.###.#############.#.###.#####.###.#.#",
  "#.....#.....#.......#...#.#.....#...#.#",
  "#######.#.###.#########.###.###.#.###.#",
  "#.#...#.......#.......#.....#.#.#...#.#",
  "#.#.#.#.#######.......#######.#.###.###",
  "#...#.#.#...#...........#.....#.#.#...#",
  "#####.#.#.#.#.#.......#.#.#.###.#.###.#",
  "#.....#...#.............#.#.........#.#",
  "#.#############.###################.#.#",
  "#.............#.....#...........#...#.#",
  "#.###.#######.#####.#.#.#######.#.###.#",
  "#.#.........#...#...#.#.#.#.....#...#.#",
  "#.#.###.###.#####.#####.#.#.#.#######.#",
  "#.#.......#.............#.............#",
  "###.###################.###############",
  "#...#.....#.......#.#.#.......#...#...#",
  "###.#.#.#.#####.#.#.#.#.#####.#.#.#.#.#",
  "#...#.#.#.......#...#.#...#.....#...#.#",
  "#.###.#.###########.#.#.#.###########.#",
  "#.............#.....#.#.#.............#",
  "###.......#.###.#####.#######.........#",
  "#.........#.....#...#.......#.........#",
  "#.#.......#.#####.#.#######.#.........#",
  "#.#.......#.......#.#.....#...........#",
  "#.#.###.#.#.#####.#.#.###.###.........#",
  "#...#.....#.......#.#...#.............#",
  "#######################################"
];

const CODES: Record<string, number> = { "#": W, ".": F, X, A };

const grid = ROWS.map((row) => [...row].map((ch) => CODES[ch]));
grid[3][38] = A;

export const MAP: number[][] = grid;
