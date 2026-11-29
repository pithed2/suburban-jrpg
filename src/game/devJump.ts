/**
 * Dev quest jump. Builds a save that starts quest N with quests 1 to N-1 done.
 * The data is in each quest file under "devJump". See docs/engine.md.
 *
 * No Phaser code here, so npm run check can test it headless.
 */
import { levelTable } from "./dragonWarriorMath";
import { quests, type QuestDefinition } from "./quests";
import { createInitialGameState, type GameState } from "./state";

/** Flags that belong to the player's dev settings, not to the story. */
const DEV_FLAGS = ["devRandomEncountersDisabled"];

/** 1-based quest numbers that have a devJump.start block. */
export function jumpableQuestNumbers(): number[] {
  return quests.flatMap((quest, index) => (quest.devJump?.start ? [index + 1] : []));
}

/**
 * Applies the "done" block of the first `count` quests: story flags, opened
 * chests, key items, and the completed quest list.
 */
export function applyQuestsDone(state: GameState, count: number): void {
  for (const quest of quests.slice(0, count)) {
    const done = quest.devJump?.done;
    Object.assign(state.flags, done?.flags ?? {});
    for (const chestId of done?.openChests ?? []) {
      if (!state.openedChestIds.includes(chestId)) state.openedChestIds.push(chestId);
    }
    for (const itemId of done?.items ?? []) {
      if (!state.player.inventory.includes(itemId)) state.player.inventory.push(itemId);
    }
    if (!state.completedQuestIds.includes(quest.id)) state.completedQuestIds.push(quest.id);
  }
}

/**
 * A fresh state at the start of quest `questNumber` (1-based). Returns
 * undefined when that quest has no devJump.start block.
 */
export function buildQuestJumpState(questNumber: number, playerName = "DAD", keepFrom?: GameState): GameState | undefined {
  const quest: QuestDefinition | undefined = quests[questNumber - 1];
  const start = quest?.devJump?.start;
  if (!quest || !start) return undefined;

  const state = createInitialGameState();
  state.player.name = playerName.trim() || "DAD";
  applyQuestsDone(state, questNumber - 1);

  const row = levelTable.find((entry) => entry.level === start.level) ?? levelTable[0];
  Object.assign(state.player, {
    level: row.level,
    xp: row.xp,
    maxHp: row.maxHp,
    hp: row.maxHp,
    maxDadPoints: row.maxDadPoints,
    dadPoints: row.maxDadPoints,
    strength: row.strength,
    agility: row.agility,
    // Same rule as a level-up in dragonWarriorMath.ts.
    defense: row.level === 1 ? state.player.defense : Math.floor(row.agility / 2),
    cash: start.cash ?? state.player.cash,
  });
  state.player.equipment = {
    weaponId: start.weapon ?? state.player.equipment.weaponId,
    armorId: start.armor ?? state.player.equipment.armorId,
  };
  // Consumables can repeat, so these are pushed as listed.
  state.player.inventory.push(...(start.inventory ?? []));

  Object.assign(state.flags, start.flags ?? {});
  state.quest = {
    questId: quest.id,
    activeStepId: start.step ?? quest.steps[0].id,
    completedStepIds: [...(start.completedSteps ?? [])],
  };

  for (const flag of DEV_FLAGS) {
    if (keepFrom?.flags[flag] !== undefined) state.flags[flag] = keepFrom.flags[flag];
  }

  return state;
}
