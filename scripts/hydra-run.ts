/**
 * Quest 4 sim. Two tables:
 *   1. Regular fights per roof level (and the yard and Dave's garage), with the
 *      gear a player has there, at full HP: win rate, HP lost, fights per level.
 *   2. The real boss run: walk from the roof ladder to the Downspout with real
 *      random encounters and drops, then fight the Hydra with what is left.
 *      The balance report starts bosses at full HP and DP; this one does not.
 * Run: npm run hydra   (RUNS=4000 LEVELS=10,11,12,13 to change the grid)
 *
 * Dad's policy (a solid player, same as npm run mole): FIGHT. In the boss
 * fight, heal at a safe HP floor with Duct Tape, then food. Between fights,
 * drink energy drinks and coffee into missing DP/HP, keep pizza and bratwurst
 * for the boss.
 */
import { BattleManager } from "../src/game/BattleManager";
import { getArea, getEnemy, items, type EnemyDefinition } from "../src/game/content";
import { getUnlockedDadSkills } from "../src/game/dadSkills";
import { levelTable } from "../src/game/dragonWarriorMath";
import { random, seeded, setRandomSource } from "../src/game/engine/rng";
import { useConsumable } from "../src/game/itemUse";
import { createInitialGameState, type GameState } from "../src/game/state";

const RUNS = Number(process.env.RUNS ?? 4000);
const LEVELS = (process.env.LEVELS ?? "10,11,12,13,14").split(",").map(Number);
setRandomSource(seeded(20261208));

const SPADE = { weapon: "flat-edge-spade", armor: "grass-stained-sneakers" };
const BLOWER = { weapon: "leaf-blower", armor: "good-hoodie" };
type Gear = typeof SPADE;

// Route, roof ladder (5,42) to the Downspout (34,40) via all four leaf piles: tiles walked in
// each encounter zone, and a tile in that zone. The gutter run down to the
// boss room has no encounters.
const ROUTE: Array<{ tiles: number; col: number; row: number }> = [
  { tiles: 30, col: 9, row: 35 },  // eaves: landing, the long ladder, out and back to the eave leaf pile
  { tiles: 34, col: 20, row: 20 }, // gutters: dormer landing, gutter run, corner
];
const STEP_TILES = 5; // stepDistance 80 px over 16 px tiles
const FOODS = ["grilled-bratwurst", "leftover-pizza"];

function dad(level: number, gear: Gear, extra: string[] = []): GameState {
  const row = levelTable.find((entry) => entry.level === level)!;
  const state = createInitialGameState();
  Object.assign(state.player, {
    level, xp: row.xp, maxHp: row.maxHp, hp: row.maxHp,
    maxDadPoints: row.maxDadPoints, dadPoints: row.maxDadPoints,
    strength: row.strength, agility: row.agility, defense: Math.floor(row.agility / 2),
  });
  state.player.equipment = { weaponId: gear.weapon, armorId: gear.armor };
  state.player.inventory = [gear.weapon, gear.armor, ...extra];
  return state;
}

const tape = (state: GameState) => getUnlockedDadSkills(state.player.level, state).filter((s) => s.kind === "heal").pop();

function fight(enemy: EnemyDefinition, state: GameState, floor: number, useFood: boolean): boolean {
  const battle = new BattleManager();
  if (battle.start(enemy, state).defeated) return false;
  for (let t = 0; t < 80; t++) {
    const heal = tape(state);
    const food = useFood ? FOODS.find((id) => state.player.inventory.includes(id)) : undefined;
    const low = state.player.hp <= floor;
    const result = low && heal && state.player.dadPoints >= heal.cost ? battle.useDadSkill(state, heal.id)
      : low && food ? battle.useItem(state, food)
      : battle.useFight(state);
    if (result.victory) return true;
    const enemyTurn = battle.useEnemyTurn(state);
    if (enemyTurn.fled) return true;
    if (enemyTurn.defeated) return false;
  }
  return false;
}

function topUp(state: GameState): void {
  const p = state.player;
  const drink = items.find((i) => i.id === "energy-drink")!.restoreDp ?? 4;
  while (p.inventory.includes("energy-drink") && p.maxDadPoints - p.dadPoints >= drink) useConsumable(state, "energy-drink", false);
  const coffee = items.find((i) => i.id === "cold-coffee")!.heal ?? 20;
  while (p.inventory.includes("cold-coffee") && p.maxHp - p.hp >= coffee) useConsumable(state, "cold-coffee", false);
}

function pool(areaId: string, col: number, row: number) {
  return getArea(areaId).randomEncounters!.entries.filter((e) =>
    !e.regions || e.regions.some(([c0, r0, c1, r1]) => col >= c0 && col <= c1 && row >= r0 && row <= r1));
}

function climb(state: GameState): boolean {
  const enc = getArea("roof").randomEncounters!;
  let cooldown = 0;
  for (const leg of ROUTE) {
    const entries = pool("roof", leg.col, leg.row);
    const total = entries.reduce((s, e) => s + e.weight, 0);
    for (let step = 0; step < Math.floor(leg.tiles / STEP_TILES); step++) {
      if (cooldown > 0) { cooldown -= 1; continue; }
      if (random() >= enc.baseChance) continue;
      cooldown = enc.cooldownRolls;
      let roll = random() * total;
      const entry = entries.find((e) => (roll -= e.weight) < 0) ?? entries[0];
      if (!fight(getEnemy(entry.enemyId), state, Math.floor(state.player.maxHp * 0.45), false)) return false;
      topUp(state);
    }
  }
  return true;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

// ── 1. Regular fights per zone ──────────────────────────────────────────────
const ZONES = [
  { label: "front yard", area: "frontyard", col: 10, row: 10, gear: SPADE },
  { label: "Dave's garage", area: "davesgarage", col: 12, row: 14, gear: SPADE },
  { label: "roof: eaves", area: "roof", col: 9, row: 35, gear: SPADE },
  { label: "roof: gutters", area: "roof", col: 20, row: 20, gear: BLOWER },
  { label: "roof: chimney peak", area: "roof", col: 30, row: 8, gear: BLOWER },
];
console.log(`Regular fights from full HP (${RUNS / 4} per cell): win rate / HP lost as % of max.`);
for (const zone of ZONES) {
  const entries = pool(zone.area, zone.col, zone.row);
  const total = entries.reduce((s, e) => s + e.weight, 0);
  console.log(`\n${zone.label} (${zone.gear.weapon} / ${zone.gear.armor})`);
  for (const level of LEVELS) {
    const cells: string[] = [];
    let avgXp = 0;
    for (const entry of entries) {
      const enemy = getEnemy(entry.enemyId);
      avgXp += (enemy.xpReward * entry.weight) / total;
      let wins = 0; let lost = 0;
      for (let i = 0; i < RUNS / 4; i++) {
        const state = dad(level, zone.gear);
        if (fight(enemy, state, -1, false)) wins += 1;
        lost += (state.player.maxHp - state.player.hp) / state.player.maxHp;
      }
      cells.push(`${enemy.name.split(" ").slice(-1)[0].slice(0, 7).padEnd(7)} ${pct(wins / (RUNS / 4)).padStart(4)}/${pct(lost / (RUNS / 4)).padStart(4)}`);
    }
    const row = levelTable.find((r) => r.level === level)!;
    const next = levelTable.find((r) => r.level === level + 1);
    const fights = next ? Math.ceil((next.xp - row.xp) / avgXp) : 0;
    console.log(`  LV${String(level).padEnd(3)}${cells.join("  ")}   ~${fights} fights to LV${level + 1}`);
  }
}

// ── 2. The boss run ─────────────────────────────────────────────────────────
const scenarios = [
  { label: "scoop, blower, hoodie", gear: BLOWER, extra: ["gutter-scoop"] },
  { label: "scoop, blower, hoodie, 3 pizza", gear: BLOWER, extra: ["gutter-scoop", ...Array(3).fill("leftover-pizza")] },
  { label: "scoop, spade, sneakers", gear: SPADE, extra: ["gutter-scoop"] },
  { label: "no scoop, blower, hoodie, 3 pizza", gear: BLOWER, extra: Array(3).fill("leftover-pizza") },
];
const boss = getEnemy("downspout-hydra");
const biggest = Math.max(...[boss.attackPattern, ...(boss.phases ?? []).map((p) => p.attackPattern ?? [])]
  .flat().map((a) => a.damageMax ?? a.damage)) + 1;
console.log(`\nDownspout Hydra after the climb (${RUNS} runs per cell).`);
console.log(`${"".padEnd(36)}${LEVELS.map((l) => `LV${l}`.padStart(6)).join("")}   at the door, LV12`);
for (const s of scenarios) {
  const cells: string[] = [];
  let door = "";
  for (const level of LEVELS) {
    let wins = 0; let reached = 0; let hp = 0; let dp = 0;
    for (let i = 0; i < RUNS; i++) {
      const state = dad(level, s.gear, s.extra);
      if (!climb(state)) continue;
      reached += 1; hp += state.player.hp; dp += state.player.dadPoints;
      const scooped = state.player.inventory.includes("gutter-scoop");
      // Heal before the biggest hit can kill (armor and the scoop shrink it).
      const armor = items.find((i) => i.id === s.gear.armor)?.defense ?? 0;
      const floor = Math.ceil((biggest - armor) * (scooped ? 0.8 : 1)) + 2;
      if (fight(boss, state, floor, true)) wins += 1;
    }
    cells.push(pct(wins / RUNS).padStart(6));
    if (level === 12) door = `HP ${Math.round(hp / reached)}, DP ${Math.round(dp / reached)}, died on the way ${pct(1 - reached / RUNS)}`;
  }
  console.log(`${s.label.padEnd(36)}${cells.join("")}   ${door}`);
}
