/**
 * Lasting status effects from monster hits. Every status has a counter:
 *
 *   itchy   Spider and ant bites. Stays until cured. Drains 1 HP every few
 *           steps in the field (never below 1), like Dragon Warrior poison.
 *           Cured by Calamine Lotion (Dome Hepot) or a wife check-in.
 *   wobbly  Slipped on slime or a sprinkler. Lasts through the NEXT battle:
 *           Fight whiffs more often, then it wears off. A wife check-in also
 *           clears it.
 *
 * Getting knocked out clears everything (Dad wakes up in the recliner).
 * Enemies opt in with `inflicts` in enemies.json.
 */
import type { GameState } from "./state";

export type StatusId = "itchy" | "wobbly";

export interface StatusDefinition {
  id: StatusId;
  /** Short label for the stat panels. */
  label: string;
  /** Shown when an enemy inflicts it. */
  inflictedMessage: string;
}

export const STATUSES: Record<StatusId, StatusDefinition> = {
  itchy: { id: "itchy", label: "ITCHY", inflictedMessage: "Dad is ITCHY! It will not stop on its own." },
  wobbly: { id: "wobbly", label: "OFF BAL", inflictedMessage: "Dad is OFF BALANCE! Next fight, his swings go wide." },
};

/** Field drain for itchy: lose 1 HP every this many steps. */
export const ITCHY_STEPS_PER_HP = 6;
/** Extra chance that Fight whiffs while wobbly. */
export const WOBBLY_WHIFF_CHANCE = 0.3;

export function hasStatus(state: GameState, id: StatusId): boolean {
  return state.player.status.includes(id);
}

/** Adds a status. Returns false when Dad already has it. */
export function addStatus(state: GameState, id: StatusId): boolean {
  if (hasStatus(state, id)) return false;
  state.player.status.push(id);
  return true;
}

export function removeStatus(state: GameState, id: StatusId): boolean {
  const before = state.player.status.length;
  state.player.status = state.player.status.filter((current) => current !== id);
  return state.player.status.length !== before;
}

export function clearStatuses(state: GameState): boolean {
  const had = state.player.status.length > 0;
  state.player.status = [];
  return had;
}

/** "ITCHY OFF BAL" (or one per line with "\n"), or "" when Dad is fine. */
export function statusLabel(state: GameState, separator = " "): string {
  return state.player.status
    .map((id) => STATUSES[id as StatusId]?.label ?? id.toUpperCase())
    .join(separator);
}

let itchySteps = 0;

/** Call on every field step. Returns true when itching cost Dad 1 HP. */
export function tickFieldStatus(state: GameState): boolean {
  if (!hasStatus(state, "itchy")) {
    itchySteps = 0;
    return false;
  }
  itchySteps += 1;
  if (itchySteps < ITCHY_STEPS_PER_HP) return false;
  itchySteps = 0;
  if (state.player.hp <= 1) return false;
  state.player.hp -= 1;
  return true;
}
