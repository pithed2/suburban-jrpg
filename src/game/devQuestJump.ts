/**
 * Dev helper behind Shift+1 / Shift+2 / Shift+3: builds a save that starts
 * quest N with roughly the level, gear and flags a player would have on
 * arrival. Levels follow balance.json's area target levels.
 */
import { levelTable } from "./dragonWarriorMath";
import { quests } from "./quests";
import { createInitialGameState, type GameState } from "./state";

interface QuestJumpPreset {
  level: number;
  cash: number;
  inventory: string[];
  weaponId: string;
  armorId: string;
  /** Flags the earlier quests leave set. */
  flags: string[];
  /** Steps the quest's opening scene completes before handing over control. */
  completedSteps: string[];
  activeStep: string;
}

const DRYER_DONE = ["inspectedDryer", "foundWrench", "basementFirstAidOpened", "bossDefeated", "dryerFixed"];
const BATHROOM_DONE = ["visitedHomeDepot", "ownsPlunger", "toiletInspected", "clogBossDefeated", "bathroomFixed"];

const PRESETS: QuestJumpPreset[] = [
  {
    level: 1,
    cash: 12,
    inventory: [],
    weaponId: "two-hands",
    armorId: "dads-cardigan",
    flags: [],
    completedSteps: ["talk-to-wife"],
    activeStep: "inspect-dryer",
  },
  {
    level: 5,
    cash: 60,
    inventory: ["adjustable-wrench", "rubber-mallet", "garden-gloves", "ibuprofen", "cold-coffee"],
    weaponId: "rubber-mallet",
    armorId: "garden-gloves",
    flags: DRYER_DONE,
    completedSteps: ["talk-to-wife-bathroom"],
    activeStep: "visit-home-depot",
  },
  {
    level: 8,
    cash: 120,
    inventory: [
      "adjustable-wrench", "rubber-mallet", "garden-gloves", "plunger-of-the-gods", "tool-belt",
      "ibuprofen", "cold-coffee", "energy-drink",
    ],
    weaponId: "plunger-of-the-gods",
    armorId: "tool-belt",
    flags: [...DRYER_DONE, ...BATHROOM_DONE],
    completedSteps: ["talk-to-wife-lawn"],
    activeStep: "inspect-lawn",
  },
];

export const devQuestJumpCount = Math.min(PRESETS.length, quests.length);

export function buildQuestJumpState(questNumber: number, playerName: string, randomsDisabled: boolean): GameState {
  const preset = PRESETS[questNumber - 1];
  const quest = quests[questNumber - 1];
  const row = levelTable.find((entry) => entry.level === preset.level) ?? levelTable[0];
  const state = createInitialGameState();

  Object.assign(state.player, {
    name: playerName.trim() || "DAD",
    level: row.level,
    xp: row.xp,
    hp: row.maxHp,
    maxHp: row.maxHp,
    dadPoints: row.maxDadPoints,
    maxDadPoints: row.maxDadPoints,
    strength: row.strength,
    agility: row.agility,
    defense: row.level === 1 ? state.player.defense : Math.floor(row.agility / 2),
    cash: preset.cash,
    inventory: [...preset.inventory],
    equipment: { weaponId: preset.weaponId, armorId: preset.armorId },
  });

  state.flags.talkedToWife = true;
  state.flags.devRandomEncountersDisabled = randomsDisabled;
  preset.flags.forEach((flag) => { state.flags[flag] = true; });
  state.completedQuestIds = quests.slice(0, questNumber - 1).map((done) => done.id);
  state.quest = { questId: quest.id, activeStepId: preset.activeStep, completedStepIds: [...preset.completedSteps] };
  return state;
}
