import { buildQuestJumpState } from "./devJump";
import { normalizeGear } from "./gear";
import { repairQuestProgress } from "./quests";
import { createInitialGameState, type GameState } from "./state";

const saveKey = "the-in-laws-are-coming-save";
const legacySaveKey = "suburban-jrpg-save";
let currentState = createInitialGameState();
/** The last JSON written, so a save with no changes does not flash "SAVED". */
let lastWritten: string | null = null;
const saveListeners = new Set<() => void>();

/** Called after each save that changed something. Returns an unsubscribe. */
export function onGameSaved(listener: () => void): () => void {
  saveListeners.add(listener);
  return () => saveListeners.delete(listener);
}

export function getGameState(): GameState {
  return currentState;
}

export function resetGameState(): GameState {
  const playerName = currentState.player.name;
  currentState = createInitialGameState();
  currentState.player.name = playerName;
  return currentState;
}

export function clearSavedGameState(): GameState {
  localStorage.removeItem(saveKey);
  localStorage.removeItem(legacySaveKey);
  lastWritten = null;
  currentState = createInitialGameState();
  return currentState;
}

export function startFirstQuestGameState(playerName = "DAD"): GameState {
  currentState = createInitialGameState();
  currentState.player.name = playerName.trim() || "DAD";
  currentState.flags.talkedToWife = true;
  currentState.quest.activeStepId = "inspect-dryer";
  currentState.quest.completedStepIds = ["talk-to-wife"];
  saveGameState(currentState);
  return currentState;
}

/**
 * Dev: replace the game with a save at the start of quest N (1-based).
 * Keeps the player name and dev toggles. Returns false when quest N has no
 * devJump data.
 */
export function jumpToQuestGameState(questNumber: number): boolean {
  const next = buildQuestJumpState(questNumber, currentState.player.name || "DAD", currentState);
  if (!next) return false;
  currentState = next;
  normalizeGear(currentState);
  saveGameState(currentState);
  return true;
}

export function saveGameState(state: GameState = currentState): void {
  const json = JSON.stringify(state);
  if (json === lastWritten) return;
  localStorage.setItem(saveKey, json);
  lastWritten = json;
  saveListeners.forEach((listener) => listener());
}

/** True when the loaded game has a named Dad (a save worth continuing). */
export function hasSavedGame(): boolean {
  return Boolean(localStorage.getItem(saveKey) ?? localStorage.getItem(legacySaveKey)) && Boolean(currentState.player.name);
}

export function loadSavedGameState(): GameState | undefined {
  const saved = localStorage.getItem(saveKey) ?? localStorage.getItem(legacySaveKey);

  if (!saved) {
    return undefined;
  }

  currentState = normalizeGameState(JSON.parse(saved) as GameState);
  lastWritten = JSON.stringify(currentState);
  return currentState;
}

function normalizeGameState(state: GameState): GameState {
  const fallback = createInitialGameState();

  state.player.name ??= fallback.player.name;
  state.player.strength ??= fallback.player.strength;
  state.player.agility ??= fallback.player.agility;
  state.player.defense ??= fallback.player.defense;
  state.player.cash ??= fallback.player.cash;
  state.player.status ??= [];
  state.player.equipment ??= fallback.player.equipment;
  state.player.equipment.weaponId ??= fallback.player.equipment.weaponId;
  state.player.equipment.armorId ??= fallback.player.equipment.armorId;
  state.flags.circuitBreakerOff ??= fallback.flags.circuitBreakerOff;
  state.flags.devRandomEncountersDisabled ??= fallback.flags.devRandomEncountersDisabled;
  state.flags.basementFirstAidOpened ??= fallback.flags.basementFirstAidOpened;
  state.openedChestIds ??= fallback.openedChestIds;
  state.completedQuestIds ??= inferCompletedQuests(state);
  state.flags = { ...fallback.flags, ...state.flags };
  repairQuestProgress(state);

  if (state.player.equipment.weaponId === "percussive-maintenance") {
    state.player.equipment.weaponId = "two-hands";
  }

  normalizeGear(state);

  if (!state.flags.basementFirstAidOpened) {
    state.player.inventory = state.player.inventory.filter((itemId) => itemId !== "ibuprofen");
  }

  return state;
}

/** Saves from before completedQuestIds existed: infer from the old flags. */
function inferCompletedQuests(state: GameState): string[] {
  const done: string[] = [];
  if (state.flags.dryerFixed) done.push("fix-dryer");
  if (state.flags.bathroomFixed) done.push("fix-bathroom");
  return done;
}
