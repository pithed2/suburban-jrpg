import { getItem, type ItemDefinition } from "./content";
import { rollHealing } from "./dragonWarriorMath";
import { removeStatus, type StatusId } from "./status";
import type { GameState } from "./state";

export interface ItemUseResult {
  used: boolean;
  message: string;
}

/** Consumables in the bag, one entry per item id, with how many Dad is carrying. */
export function getUsableItems(state: GameState): { item: ItemDefinition; count: number }[] {
  const counts = new Map<string, number>();

  for (const itemId of state.player.inventory) {
    if (getItem(itemId)?.kind === "consumable") {
      counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
    }
  }

  return [...counts].map(([itemId, count]) => ({ item: getItem(itemId)!, count }));
}

/**
 * Uses one consumable from the bag. In battle the item is always spent (the
 * turn is gone either way); in the field Dad won't waste one that would do nothing.
 */
export function useConsumable(state: GameState, itemId: string, inBattle: boolean): ItemUseResult {
  const itemIndex = state.player.inventory.indexOf(itemId);
  const item = getItem(itemId);

  if (itemIndex === -1 || item?.kind !== "consumable") {
    return { used: false, message: "You pat every cargo pocket.\nNo useful items answer the call." };
  }

  if (item.cures?.length) {
    const cured = item.cures.filter((id) => state.player.status.includes(id));
    if (cured.length === 0) {
      return { used: false, message: `Nothing to treat right now.\nSave the ${item.name}.` };
    }
    state.player.inventory.splice(itemIndex, 1);
    cured.forEach((id) => removeStatus(state, id as StatusId));
    return { used: true, message: `You use ${item.name}.\n${item.cureMessage ?? "Dad feels like himself again."}` };
  }

  if (!inBattle) {
    if (item.restoreDp && state.player.dadPoints >= state.player.maxDadPoints) {
      return { used: false, message: "Dad Points are already full.\nSave it for later." };
    }
    if (!item.restoreDp && state.player.hp >= state.player.maxHp) {
      return { used: false, message: "HP is already full.\nSave it for later." };
    }
  }

  state.player.inventory.splice(itemIndex, 1);

  if (item.restoreDp) {
    const restored = Math.min(state.player.maxDadPoints - state.player.dadPoints, item.restoreDp);
    state.player.dadPoints += restored;
    return { used: true, message: `You use ${item.name}.\nDad Points recover by ${restored}.` };
  }

  const healing = item.heal ? rollHealing(Math.max(1, item.heal - 3), item.heal + 4) : rollHealing();
  const restored = Math.min(state.player.maxHp - state.player.hp, healing);
  state.player.hp += restored;
  return { used: true, message: `You use ${item.name}.\nHP recovers by ${restored}.` };
}
