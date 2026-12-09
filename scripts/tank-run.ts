/**
 * Quest 5 sim. Two tables, same method as npm run hydra:
 *   1. Regular fights per zone of the Mechanical Room (and the Archive), with
 *      the gear a player has there, at full HP: win rate, HP lost, fights per level.
 *   2. The real boss runs (manual and/or drained): walk the shortest path from the basement door to
 *      the Tank with real random encounters and drops, then fight the Tank
 *      with what is left. (The basement walk before the door is left out: its
 *      LV1-5 monsters cannot hurt a LV12 Dad.)
 * Run: npm run tank   (RUNS=4000 LEVELS=12,13,14,15,16 to change the grid)
 *
 * Dad's policy (a solid player, same as npm run hydra): FIGHT. In the boss
 * fight, heal with Duct Tape, then food, when HP is at or under what the next
 * hit can do (he reads the PRESSURE counter, so he heals before a blast).
 * Between fights, drink energy drinks and coffee into missing DP/HP, keep
 * pizza and bratwurst for the boss. The "Call Dave" rows also spend spare DP
 * on Call Dave (only above twice the heal floor, keeping 3 heals in reserve).
 */
import { BattleManager } from "../src/game/BattleManager";
import { getArea, getEnemy, items, type EnemyAttack, type EnemyDefinition } from "../src/game/content";
import { getUnlockedDadSkills } from "../src/game/dadSkills";
import { levelTable } from "../src/game/dragonWarriorMath";
import { random, seeded, setRandomSource } from "../src/game/engine/rng";
import { useConsumable } from "../src/game/itemUse";
import { MAP, F, X, A, SPAWNS, TANK } from "../src/game/maps/mechanical";
import { createInitialGameState, type GameState } from "../src/game/state";

const RUNS = Number(process.env.RUNS ?? 4000);
const LEVELS = (process.env.LEVELS ?? "12,13,14,15,16").split(",").map(Number);
setRandomSource(seeded(20261209));

const BLOWER = { weapon: "leaf-blower", armor: "good-hoodie" };
const WRENCH = { weapon: "pipe-wrench", armor: "reading-glasses" };
type Gear = typeof BLOWER;
const STEP_TILES = 5; // stepDistance 80 px over 16 px tiles
const FOODS = ["grilled-bratwurst", "leftover-pizza"];

function dad(level: number, gear: Gear, extra: string[] = [], flags: Record<string, boolean> = {}): GameState {
  const row = levelTable.find((entry) => entry.level === level)!;
  const state = createInitialGameState();
  Object.assign(state.player, {
    level, xp: row.xp, maxHp: row.maxHp, hp: row.maxHp,
    maxDadPoints: row.maxDadPoints, dadPoints: row.maxDadPoints,
    strength: row.strength, agility: row.agility, defense: Math.floor(row.agility / 2),
  });
  state.player.equipment = { weaponId: gear.weapon, armorId: gear.armor };
  state.player.inventory = [gear.weapon, gear.armor, ...extra];
  Object.assign(state.flags, flags);
  return state;
}

const tape = (state: GameState) => getUnlockedDadSkills(state.player.level, state).filter((s) => s.kind === "heal").pop();
const listedMax = (attacks: EnemyAttack[]) => Math.max(...attacks.map((a) => a.damageMax ?? a.damage)) + 1;

/** HP floor: heal at or under what the next hit can do, after armor. */
function nextHitFloor(enemy: EnemyDefinition, battle: BattleManager, state: GameState): number {
  const armor = items.find((i) => i.id === state.player.equipment.armorId)?.defense ?? 0;
  const gauge = battle.pressureGauge?.match(/(\d+)\/(\d+)/);
  const blastNext = gauge && Number(gauge[2]) - Number(gauge[1]) === 1;
  const hit = blastNext && enemy.pressure ? listedMax([enemy.pressure.attack])
    : listedMax([enemy.attackPattern, ...(enemy.phases ?? []).map((p) => p.attackPattern ?? [])].flat());
  return hit - armor + 2;
}

function fight(enemy: EnemyDefinition, state: GameState, boss: boolean, callDave = false): boolean {
  const battle = new BattleManager();
  if (battle.start(enemy, state).defeated) return false;
  const regularFloor = Math.floor(state.player.maxHp * 0.45);
  for (let t = 0; t < 100; t++) {
    const heal = tape(state);
    const food = boss ? FOODS.find((id) => state.player.inventory.includes(id)) : undefined;
    const floor = boss ? nextHitFloor(enemy, battle, state) : regularFloor;
    const low = state.player.hp <= floor;
    const dave = callDave && getUnlockedDadSkills(state.player.level, state).find((s) => s.id === "call-dave");
    const reserve = (heal?.cost ?? 0) * 3;
    const result = low && heal && state.player.dadPoints >= heal.cost ? battle.useDadSkill(state, heal.id)
      : low && food ? battle.useItem(state, food)
      : dave && state.player.hp > floor * 2 && state.player.dadPoints >= dave.cost + reserve ? battle.useDadSkill(state, dave.id)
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

/** Shortest path (BFS) from the basement doorway to the tile next to the Tank. */
function route(): Array<[number, number]> {
  const walk = (c: number, r: number) => [F, X, A].includes(MAP[r]?.[c]);
  const start = SPAWNS.basement;
  const goal = `${TANK[0] - 2},${TANK[1]}`; // inside the hotspot radius
  const prev = new Map<string, string>([[`${start[0]},${start[1]}`, ""]]);
  const queue: Array<[number, number]> = [[start[0], start[1]]];
  while (queue.length) {
    const [c, r] = queue.shift()!;
    if (`${c},${r}` === goal) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${c + dc},${r + dr}`;
      if (prev.has(key) || !walk(c + dc, r + dr)) continue;
      prev.set(key, `${c},${r}`);
      queue.push([c + dc, r + dr]);
    }
  }
  const path: Array<[number, number]> = [];
  for (let key = goal; key; key = prev.get(key)!) path.unshift(key.split(",").map(Number) as [number, number]);
  return path;
}
const PATH = route();

function walkToTank(state: GameState): boolean {
  const enc = getArea("mechanical").randomEncounters!;
  let cooldown = 0;
  for (let i = STEP_TILES; i < PATH.length; i += STEP_TILES) {
    const [col, row] = PATH[i];
    const entries = pool("mechanical", col, row);
    if (entries.length === 0) continue; // the Tank's alcove has no encounters
    if (cooldown > 0) { cooldown -= 1; continue; }
    if (random() >= enc.baseChance) continue;
    cooldown = enc.cooldownRolls;
    const total = entries.reduce((s, e) => s + e.weight, 0);
    let roll = random() * total;
    const entry = entries.find((e) => (roll -= e.weight) < 0) ?? entries[0];
    if (!fight(getEnemy(entry.enemyId), state, false)) return false;
    topUp(state);
  }
  return true;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

// ── 1. Regular fights per zone ──────────────────────────────────────────────
const ZONES = [
  { label: "maze (pipes, rows 0-20)", area: "mechanical", col: 10, row: 10, gear: BLOWER },
  { label: "maze, new gear", area: "mechanical", col: 10, row: 10, gear: WRENCH },
  { label: "way to the Tank", area: "mechanical", col: 25, row: 25, gear: WRENCH },
  { label: "deep zone (Anode Rod Wyrms)", area: "mechanical", col: 10, row: 23, gear: WRENCH },
  { label: "Crawlspace Archive", area: "archive", col: 10, row: 10, gear: BLOWER },
];
console.log(`Route from the basement door to the Tank: ${PATH.length - 1} tiles.`);
console.log(`Regular fights from full HP (${RUNS / 4} per cell): win rate / HP lost as % of max.`);
for (const zone of ZONES) {
  const entries = pool(zone.area, zone.col, zone.row);
  const total = entries.reduce((s, e) => s + e.weight, 0);
  console.log(`\n${zone.label} (${zone.gear.weapon} / ${zone.gear.armor})`);
  for (const level of LEVELS) {
    const cells: string[] = [];
    let avgXp = 0;
    const seen = new Set<string>();
    for (const entry of entries) {
      const enemy = getEnemy(entry.enemyId);
      avgXp += (enemy.xpReward * entry.weight) / total;
      if (seen.has(enemy.id)) continue;
      seen.add(enemy.id);
      let wins = 0; let lost = 0;
      for (let i = 0; i < RUNS / 4; i++) {
        const state = dad(level, zone.gear);
        if (fight(enemy, state, false)) wins += 1;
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

// ── 2. The boss runs ────────────────────────────────────────────────────────
function bossTable(title: string, enemyId: string, walk: (s: GameState) => boolean,
  scenarios: Array<{ label: string; gear: Gear; extra: string[]; flags?: Record<string, boolean>; dave?: boolean }>): void {
  const boss = getEnemy(enemyId);
  console.log(`\n${title} (${RUNS} runs per cell).`);
  console.log(`${"".padEnd(44)}${LEVELS.map((l) => `LV${l}`.padStart(6)).join("")}   at the door, LV14`);
  for (const s of scenarios) {
    const cells: string[] = [];
    let door = "";
    for (const level of LEVELS) {
      let wins = 0; let reached = 0; let hp = 0; let dp = 0;
      for (let i = 0; i < RUNS; i++) {
        const state = dad(level, s.gear, s.extra, { droneReturned: true, ...s.flags });
        if (!walk(state)) continue;
        reached += 1; hp += state.player.hp; dp += state.player.dadPoints;
        if (fight(boss, state, true, s.dave)) wins += 1;
      }
      cells.push(pct(wins / RUNS).padStart(6));
      if (level === 14) door = `HP ${Math.round(hp / Math.max(1, reached))}, DP ${Math.round(dp / Math.max(1, reached))}, died on the way ${pct(1 - reached / RUNS)}`;
    }
    console.log(`${s.label.padEnd(44)}${cells.join("")}   ${door}`);
  }
}

const BRATS = Array(3).fill("grilled-bratwurst");
const DRAINED = { tankDrained: true };
bossTable("The Tank after the walk from the basement door", "the-tank", walkToTank, [
  { label: "manual + drained, wrench, glasses", gear: WRENCH, extra: ["owners-manual"], flags: DRAINED },
  { label: "manual + drained, wrench, glasses, Call Dave", gear: WRENCH, extra: ["owners-manual"], flags: DRAINED, dave: true },
  { label: "manual + drained, 3 bratwurst", gear: WRENCH, extra: ["owners-manual", ...BRATS], flags: DRAINED },
  { label: "manual only, wrench, glasses", gear: WRENCH, extra: ["owners-manual"] },
  { label: "drained only, wrench, glasses", gear: WRENCH, extra: [], flags: DRAINED },
  { label: "manual + drained, blower, hoodie", gear: BLOWER, extra: ["owners-manual"], flags: DRAINED },
  { label: "neither, wrench, glasses", gear: WRENCH, extra: [] },
  { label: "neither, wrench, glasses, 3 bratwurst", gear: WRENCH, extra: [...BRATS] },
]);
bossTable("Corroded Drain Valve (drain side quest), from full HP/DP", "corroded-drain-valve", () => true, [
  { label: "blower, hoodie", gear: BLOWER, extra: [] },
  { label: "wrench, glasses", gear: WRENCH, extra: [] },
]);
