/**
 * Mole King run sim: walk the direct route from the tunnel ladder to the
 * throne room (random encounters by depth), then fight the boss with whatever
 * HP and DP are left. Compare with the balance report, which starts the boss
 * at full HP and DP.
 */
import { BattleManager } from "../src/game/BattleManager";
import { getArea, getEnemy, items, type EnemyDefinition } from "../src/game/content";
import { useConsumable } from "../src/game/itemUse";
import { DAD_SKILLS, getUnlockedDadSkills } from "../src/game/dadSkills";
import { levelTable } from "../src/game/dragonWarriorMath";
import { random, seeded, setRandomSource } from "../src/game/engine/rng";
import { createInitialGameState, type GameState } from "../src/game/state";

const RUNS = Number(process.env.RUNS ?? 4000);
setRandomSource(seeded(20261203));

// Direct route tiles per depth: ladder (4,2) -> col 6 shaft -> row 17 hall ->
// col 36 shaft -> gallery row 33 -> throne (13,31). About 9 / 45 / 30 tiles.
const ROUTE: Array<[number, number]> = process.env.SHORTCUT ? [[15, 33]] : [[9, 5], [45, 20], [30, 33]];
const STEP_TILES = 5; // stepDistance 80 px / 16 px tiles

function dad(level: number, flags: Record<string, boolean>, items: string[]): GameState {
  const row = levelTable.find((entry) => entry.level === level)!;
  const state = createInitialGameState();
  Object.assign(state.player, {
    level, xp: row.xp, maxHp: row.maxHp, hp: row.maxHp,
    maxDadPoints: row.maxDadPoints, dadPoints: row.maxDadPoints,
    strength: row.strength, agility: row.agility, defense: Math.floor(row.agility / 2),
  });
  state.player.equipment = { weaponId: "flat-edge-spade", armorId: "grass-stained-sneakers" };
  state.player.inventory = ["flat-edge-spade", "grass-stained-sneakers", ...items];
  Object.assign(state.flags, flags);
  return state;
}

const heal = (state: GameState) => getUnlockedDadSkills(state.player.level).find((s) => s.id === "duct-tape-solution");

/** One fight. Policy: fight; heal (skill, then food) when HP is at or below `floor`. */
function fight(enemy: EnemyDefinition, state: GameState, floor: number, useFood: boolean): boolean {
  const battle = new BattleManager();
  const start = battle.start(enemy, state);
  if (start.defeated) return false;
  for (let t = 0; t < 80; t++) {
    const tape = heal(state);
    const food = useFood ? ["grilled-bratwurst", "leftover-pizza"].find((id) => state.player.inventory.includes(id)) : undefined;
    let result;
    if (state.player.hp <= floor && tape && state.player.dadPoints >= tape.cost) result = battle.useDadSkill(state, tape.id);
    else if (state.player.hp <= floor && food) result = battle.useItem(state, food);
    else result = battle.useFight(state);
    if (result.victory) return true;
    const enemyTurn = battle.useEnemyTurn(state);
    if (enemyTurn.fled) return true;
    if (enemyTurn.defeated) return false;
  }
  return false;
}

// Chests on the direct route, by depth index: flood (depth 2), gallery and throne (depth 3).
const TODAY_LOOT = [{ weight: 4 }, { weight: 2, item: "cold-coffee" }, { weight: 2, item: "energy-drink" }, { weight: 1, item: "grilled-bratwurst" }];
const DEEP_LOOT = [{ weight: 4 }, { weight: 2, item: "leftover-pizza" }, { weight: 2, item: "energy-drink" }, { weight: 2, item: "grilled-bratwurst" }];
const PROPOSAL = process.env.PROPOSAL === "1";
const CHESTS: Record<number, string[][]> = PROPOSAL
  ? { 1: [["leftover-pizza", "energy-drink"]], 2: [["grilled-bratwurst", "energy-drink"], ["grilled-bratwurst", "energy-drink", "energy-drink"]] }
  : { 1: [roll(TODAY_LOOT)], 2: [roll(DEEP_LOOT), roll(DEEP_LOOT)] };
function roll(loot: Array<{ weight: number; item?: string }>): string[] { return ["@roll", JSON.stringify(loot)]; }
function openChest(state: GameState, contents: string[]) {
  if (contents[0] === "@roll") {
    const loot = JSON.parse(contents[1]) as Array<{ weight: number; item?: string }>;
    let pick = random() * loot.reduce((a, b) => a + b.weight, 0);
    const got = loot.find((l) => (pick -= l.weight) < 0) ?? loot[0];
    if (got.item) state.player.inventory.push(got.item);
  } else state.player.inventory.push(...contents);
}
/** Out of battle: drink energy drinks into DP, coffee into HP. Keep pizza and brats for the boss. */
function topUp(state: GameState) {
  const p = state.player;
  const dpItem = items.find((i) => i.id === "energy-drink")!.restoreDp ?? 4;
  while (p.inventory.includes("energy-drink") && p.maxDadPoints - p.dadPoints >= dpItem) useConsumable(state, "energy-drink", false);
  const coffee = items.find((i) => i.id === "cold-coffee")!.heal ?? 20;
  while (p.inventory.includes("cold-coffee") && p.maxHp - p.hp >= coffee) useConsumable(state, "cold-coffee", false);
}
if (process.env.TAPE_LV) DAD_SKILLS.find((s) => s.id === "duct-tape-solution")!.levelRequired = Number(process.env.TAPE_LV);
if (PROPOSAL) {
  items.find((i) => i.id === "energy-drink")!.restoreDp = Number(process.env.DRINK ?? 8);
  items.find((i) => i.id === "cold-coffee")!.heal = Number(process.env.COFFEE ?? 30);
  getEnemy("fire-ant-mound").drops = [{ item: "cold-coffee", chance: 0.12 }];
  getEnemy("rogue-sprinkler").drops = [{ item: "cold-coffee", chance: 0.1 }, { item: "energy-drink", chance: 0.12 }];
  getEnemy("vole-lieutenant").drops = [{ item: "grilled-bratwurst", chance: 0.2 }];
  getEnemy("lawn-grub").drops = [{ item: "leftover-pizza", chance: 0.18 }];
}

function descend(state: GameState): boolean {
  const area = getArea("tunnels");
  const enc = area.randomEncounters!;
  let cooldown = 0;
  for (const [depth, [tiles, row]] of ROUTE.entries()) {
    const pool = enc.entries.filter((e) => (e.regions ?? []).some(([, r0, , r1]) => row >= r0 && row <= r1));
    const total = pool.reduce((s, e) => s + e.weight, 0);
    for (let step = 0; step < Math.floor(tiles / STEP_TILES); step++) {
      if (cooldown > 0) { cooldown -= 1; continue; }
      if (random() >= enc.baseChance) continue;
      cooldown = enc.cooldownRolls;
      let pick = random() * total;
      const entry = pool.find((e) => (pick -= e.weight) < 0) ?? pool[0];
      // Trash fights: heal below 45% with the skill only, save food for the boss.
      if (!fight(getEnemy(entry.enemyId), state, Math.floor(state.player.maxHp * 0.45), false)) return false;
      topUp(state);
    }
    if (!process.env.SHORTCUT) for (const chest of CHESTS[depth] ?? []) openChest(state, chest);
    topUp(state);
  }
  return true;
}

interface Scenario { label: string; fresh: boolean; flags: Record<string, boolean>; items: string[] }
const oil = { hasCastorOil: true };
const brats = (n: number) => Array(n).fill(process.env.FOOD ?? "grilled-bratwurst");
const scenarios: Scenario[] = process.env.FOCUS ? [
  { label: "descent+chests, oil, no shop food", fresh: false, flags: oil, items: [] },
  { label: "descent+chests, oil, 3 brats", fresh: false, flags: oil, items: brats(3) },
  { label: "descent+chests, oil, 6 brats", fresh: false, flags: oil, items: brats(6) },
  { label: "descent+chests, no oil, 3 brats", fresh: false, flags: {}, items: brats(3) },
] : [
  { label: "full HP/DP at door, no oil", fresh: true, flags: {}, items: [] },
  { label: "full HP/DP at door, oil", fresh: true, flags: oil, items: [] },
  { label: "after descent, no oil", fresh: false, flags: {}, items: [] },
  { label: "after descent, oil", fresh: false, flags: oil, items: [] },
  { label: "after descent, oil, 3 brats", fresh: false, flags: oil, items: brats(3) },
  { label: "after descent, no oil, 3 brats", fresh: false, flags: {}, items: brats(3) },
];

const boss = getEnemy("mole-king");
const levels = (process.env.LEVELS ?? "9,10,11,12,13").split(",").map(Number);
const pct = (v: number) => `${Math.round(v * 100)}%`.padStart(4);
console.log(`Mole King, ${RUNS} runs per cell. Boss policy: heal at HP <= 30 (no oil) / 25 (oil).`);
console.log(`${"".padEnd(34)}${levels.map((l) => `LV${l}`.padStart(7)).join("")}   arrival HP/DP at LV10`);
for (const s of scenarios) {
  const cells: string[] = [];
  let arrival = "";
  for (const level of levels) {
    let wins = 0; let hp = 0; let dp = 0; let reached = 0;
    for (let i = 0; i < RUNS; i++) {
      const state = dad(level, s.flags, s.items);
      if (!s.fresh && !descend(state)) continue;
      const cap = Number(process.env.FOOD_CAP ?? 99);
      for (const id of ["leftover-pizza", "grilled-bratwurst"]) {
        while (state.player.inventory.filter((x) => x === "leftover-pizza" || x === "grilled-bratwurst").length > cap && state.player.inventory.includes(id)) state.player.inventory.splice(state.player.inventory.indexOf(id), 1);
      }
      reached += 1; hp += state.player.hp; dp += state.player.dadPoints;
      if (fight(boss, state, s.flags.hasCastorOil ? 25 : 30, true)) wins += 1;
    }
    cells.push(pct(wins / RUNS).padStart(7));
    if (level === 10) arrival = `${Math.round(hp / Math.max(1, reached))}/${Math.round(dp / Math.max(1, reached))} (die on way ${pct(1 - reached / RUNS)})`;
  }
  console.log(`${s.label.padEnd(34)}${cells.join("")}   ${arrival}`);
}
