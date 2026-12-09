/**
 * Mole King run sim. Walks the direct route from the tunnel ladder to the
 * throne room with real random encounters, real drops and the real loot in the
 * chests on the way, then fights the boss with what is left. The balance
 * report starts bosses at full HP and DP; this one does not.
 * Run: npm run mole   (RUNS=4000 LEVELS=9,10,11,12 to change the grid)
 *
 * Dad's policy (a solid player): FIGHT. In the boss fight, heal at a safe HP
 * floor with Duct Tape, then food. Between fights, drink energy drinks and
 * coffee into missing DP/HP and keep pizza and bratwurst for the boss.
 */
import { BattleManager } from "../src/game/BattleManager";
import { getArea, getEnemy, items, type EnemyDefinition } from "../src/game/content";
import { getUnlockedDadSkills } from "../src/game/dadSkills";
import { levelTable } from "../src/game/dragonWarriorMath";
import { random, seeded, setRandomSource } from "../src/game/engine/rng";
import { rollLoot, type LootEntry } from "../src/game/engine/script";
import { useConsumable } from "../src/game/itemUse";
import { createInitialGameState, type GameState } from "../src/game/state";

const RUNS = Number(process.env.RUNS ?? 4000);
const LEVELS = (process.env.LEVELS ?? "8,9,10,11,12,13").split(",").map(Number);
setRandomSource(seeded(20261203));

// Direct route, ladder (4,2) to throne (13,31): tiles walked per depth, a row in
// that depth (for encounter regions), and the chests on the way.
const ROUTE: Array<{ tiles: number; row: number; chests: string[] }> = [
  { tiles: 9, row: 5, chests: [] },
  { tiles: 45, row: 20, chests: ["chest:flood"] },
  { tiles: 30, row: 33, chests: ["chest:gallery", "chest:throne"] },
];
const STEP_TILES = 5; // stepDistance 80 px over 16 px tiles
const FOODS = ["grilled-bratwurst", "leftover-pizza"];

function dad(level: number, flags: Record<string, boolean>, bought: string[]): GameState {
  const row = levelTable.find((entry) => entry.level === level)!;
  const state = createInitialGameState();
  Object.assign(state.player, {
    level, xp: row.xp, maxHp: row.maxHp, hp: row.maxHp,
    maxDadPoints: row.maxDadPoints, dadPoints: row.maxDadPoints,
    strength: row.strength, agility: row.agility, defense: Math.floor(row.agility / 2),
  });
  state.player.equipment = { weaponId: "flat-edge-spade", armorId: "grass-stained-sneakers" };
  state.player.inventory = ["flat-edge-spade", "grass-stained-sneakers", ...bought];
  Object.assign(state.flags, flags);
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

function descend(state: GameState): boolean {
  const area = getArea("tunnels");
  const enc = area.randomEncounters!;
  let cooldown = 0;
  for (const leg of ROUTE) {
    const pool = enc.entries.filter((e) => (e.regions ?? []).some(([, r0, , r1]) => leg.row >= r0 && leg.row <= r1));
    const total = pool.reduce((s, e) => s + e.weight, 0);
    for (let step = 0; step < Math.floor(leg.tiles / STEP_TILES); step++) {
      if (cooldown > 0) { cooldown -= 1; continue; }
      if (random() >= enc.baseChance) continue;
      cooldown = enc.cooldownRolls;
      let pick = random() * total;
      const entry = pool.find((e) => (pick -= e.weight) < 0) ?? pool[0];
      if (!fight(getEnemy(entry.enemyId), state, Math.floor(state.player.maxHp * 0.45), false)) return false;
      topUp(state);
    }
    for (const id of leg.chests) {
      const loot = area.hotspots?.find((h) => h.id === id)?.chest?.loot as LootEntry[] | undefined;
      if (loot && !process.env.RETRY) rollLoot(state, loot);
    }
    topUp(state);
  }
  return true;
}

const oil = { hasCastorOil: true };
const scenarios = [
  { label: "oil, no shop food", flags: oil, bought: [] as string[] },
  { label: "oil, 3 pizza bought", flags: oil, bought: Array(3).fill("leftover-pizza") },
  { label: "oil, 6 pizza bought", flags: oil, bought: Array(6).fill("leftover-pizza") },
  { label: "no oil, 6 pizza bought", flags: {}, bought: Array(6).fill("leftover-pizza") },
];

const boss = getEnemy("mole-king");
const pct = (v: number) => `${Math.round(v * 100)}%`;
console.log(`Mole King after the walk down. Spade + sneakers. ${RUNS} runs per cell.`);
console.log(`${"".padEnd(28)}${LEVELS.map((l) => `LV${l}`.padStart(6)).join("")}   at the door, LV10`);
for (const s of scenarios) {
  const cells: string[] = [];
  let door = "";
  for (const level of LEVELS) {
    let wins = 0; let reached = 0; let hp = 0; let dp = 0; let food = 0;
    for (let i = 0; i < RUNS; i++) {
      const state = dad(level, s.flags, s.bought);
      if (!descend(state)) continue;
      reached += 1; hp += state.player.hp; dp += state.player.dadPoints;
      food += state.player.inventory.filter((id) => FOODS.includes(id)).length;
      // Heal before the biggest hit can kill.
      const biggest = Math.max(...boss.attackPattern.map((a) => a.damageMax ?? a.damage)) + 1;
      if (fight(boss, state, s.flags.hasCastorOil ? Math.ceil(biggest * 0.8) - 5 : biggest - 5, true)) wins += 1;
    }
    cells.push(pct(wins / RUNS).padStart(6));
    if (level === 10) door = `HP ${Math.round(hp / reached)}, DP ${Math.round(dp / reached)}, food ${(food / reached).toFixed(1)}, died on the way ${pct(1 - reached / RUNS)}`;
  }
  console.log(`${s.label.padEnd(28)}${cells.join("")}   ${door}`);
}
