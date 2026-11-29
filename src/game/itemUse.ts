/**
 * Consumable item effects, shared by the battle ITEM command and the field menu.
 */
import { getItem } from "./content";
import { rollHealing } from "./dragonWarriorMath";
import type { GameState } from "./state";

/** Consumable item ids in the bag, one entry per kind, in bag order. */
export function usableItemIds(state: GameState): string[] {
  const seen = new Set<string>();
  for (const itemId of state.player.inventory) {
    if (getItem(itemId)?.kind === "consumable") seen.add(itemId);
  }
  return [...seen];
}

/**
 * Uses one of `itemId` from the bag and applies its effect.
 * Returns the message to show, or null when the bag has none.
 */
export function useConsumable(state: GameState, itemId: string): string | null {
  const index = state.player.inventory.indexOf(itemId);
  if (index === -1) return null;

  state.player.inventory.splice(index, 1);
  const item = getItem(itemId);
  const player = state.player;

  if (item?.restoreDp) {
    const restored = Math.min(player.maxDadPoints - player.dadPoints, item.restoreDp);
    player.dadPoints += restored;
    return `You use ${item.name}.\nDad Points recover by ${restored}.`;
  }

  const healing = item?.heal ? rollHealing(Math.max(1, item.heal - 3), item.heal + 4) : rollHealing();
  const restored = Math.min(player.maxHp - player.hp, healing);
  player.hp += restored;
  return `You use ${item?.name ?? "Ibuprofen"}.\nHP recovers by ${restored}.`;
}
