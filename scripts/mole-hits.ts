import { BattleManager } from "../src/game/BattleManager";
import { getEnemy } from "../src/game/content";
import { levelTable } from "../src/game/dragonWarriorMath";
import { seeded, setRandomSource } from "../src/game/engine/rng";
import { createInitialGameState } from "../src/game/state";
setRandomSource(seeded(7));
for (const [armor, oil] of [["steel-toe-boots", true], ["steel-toe-boots", false], ["grass-stained-sneakers", true], ["grass-stained-sneakers", false], ["tool-belt", true], ["tool-belt", false]] as const) {
  const hist: Record<number, number> = {};
  for (let i = 0; i < 20000; i++) {
    const s = createInitialGameState(); const r = levelTable[9];
    Object.assign(s.player, { level: 10, maxHp: 9999, hp: 9999, strength: r.strength, agility: r.agility, defense: Math.floor(r.agility / 2) });
    s.player.equipment = { weaponId: "flat-edge-spade", armorId: armor };
    if (oil) s.flags.hasCastorOil = true;
    const b = new BattleManager(); b.start(getEnemy("mole-king"), s);
    const before = s.player.hp; b.useEnemyTurn(s); const d = before - s.player.hp; hist[d] = (hist[d] ?? 0) + 1;
  }
  const keys = Object.keys(hist).map(Number).sort((a, b) => a - b);
  const avg = keys.reduce((a, k) => a + k * hist[k], 0) / 20000;
  console.log(`${armor.padEnd(24)} oil=${oil ? "yes" : "no "}  range ${keys[0]}-${keys[keys.length - 1]}  avg ${avg.toFixed(1)}  >20: ${Math.round(100 * keys.filter((k) => k > 20).reduce((a, k) => a + hist[k], 0) / 20000)}%`);
}
