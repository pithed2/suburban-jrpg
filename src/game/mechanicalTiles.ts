/**
 * Frame numbers in the "mechanical-tiles" sheet (public/assets-active/tilesets/mechanical_16x16.png).
 * Made by scripts/art/quest5_art.py. Keep this list in the same order as FRAMES there.
 */
export const MECH = {
  // Mechanical Room
  floor: 0,
  floorStain: 1,
  floorDrain: 2,
  wall: 3,
  wallPipe: 4,
  wallVPipe: 5,
  duct: 6,
  furnace: 7,
  hatch: 8,
  stairsUp: 9,
  gauge: 10,
  puddle: 11,
  valve: 12,
  // Basement door to the Mechanical Room
  doorClosed: 13,
  doorOpen: 14,
  // Crawlspace Archive
  plywood: 15,
  dirt: 16,
  boxWall: 17,
  boxWallDark: 18,
  importantBox: 19,
  bulb: 20,
  manualShelf: 21,
  ladderUp: 22,
  xmasBox: 23,
  pipeFloor: 24,
  hoseReel: 25,
} as const;
