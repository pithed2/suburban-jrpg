/**
 * gear.ts: weapons, armor, the Shed, and what each piece of gear does.
 * ─────────────────────────────────────────────────────────────────────────────
 * Rules:
 * - Dad equips gear himself (Equip page of the menu, the shop, the Shed).
 *   Nothing equips itself.
 * - Equipped gear is also in the bag (state.player.inventory). These Two Hands
 *   are the one exception: they are always available and never stored.
 * - When Dad gets home (an area with "home": true), every weapon and armor he
 *   is not wearing goes to the Shed (state.player.shed).
 * - At the Shed, Dad can put on anything stored there. What he took off goes
 *   into the Shed in its place.
 *
 * No Phaser code here, so the check scripts can use it.
 */

import { enemies, items, type EnemyDefinition, type ItemDefinition } from "./content";
import type { GameState } from "./state";

export type GearSlot = "weapon" | "armor";

/** Always available, never stored, never sold. */
export const INNATE_WEAPON = "two-hands";

/** Tuned damage at least this many times the enemy's default reads as "GOOD VS". */
const GOOD_RATIO = 1.7;
/** Tuned damage at most this many times the default reads as "BAD VS". */
const BAD_RATIO = 0.6;

export function getGear(itemId: string): ItemDefinition | undefined {
  const item = items.find((candidate) => candidate.id === itemId);
  return item && isGearKind(item.kind) ? item : undefined;
}

export function isGear(itemId: string): boolean {
  return getGear(itemId) !== undefined;
}

function isGearKind(kind: string): kind is GearSlot {
  return kind === "weapon" || kind === "armor";
}

function equippedIds(state: GameState): string[] {
  return [state.player.equipment.weaponId, state.player.equipment.armorId];
}

export function isEquipped(state: GameState, itemId: string): boolean {
  return equippedIds(state).includes(itemId);
}

/** Dad has this gear anywhere: on, in the bag, or in the Shed. */
export function ownsGear(state: GameState, itemId: string): boolean {
  return itemId === INNATE_WEAPON
    || isEquipped(state, itemId)
    || state.player.inventory.includes(itemId)
    || state.player.shed.includes(itemId);
}

/**
 * Gear Dad has with him, weapons first, strongest first in each group.
 * Includes what he wears and These Two Hands.
 */
export function carriedGear(state: GameState): ItemDefinition[] {
  const ids = new Set<string>([INNATE_WEAPON, ...equippedIds(state)]);
  for (const id of state.player.inventory) if (isGear(id)) ids.add(id);
  return sortGear([...ids].map(getGear).filter((item): item is ItemDefinition => item !== undefined));
}

/** Gear in the Shed, weapons first, strongest first. */
export function shedGear(state: GameState): ItemDefinition[] {
  return sortGear([...new Set(state.player.shed)]
    .map(getGear)
    .filter((item): item is ItemDefinition => item !== undefined));
}

function sortGear(list: ItemDefinition[]): ItemDefinition[] {
  const score = (item: ItemDefinition) => item.kind === "weapon" ? item.power ?? 0 : item.defense ?? 0;
  return list.sort((a, b) =>
    (a.kind === b.kind ? 0 : a.kind === "weapon" ? -1 : 1) || score(b) - score(a));
}

/**
 * Puts on a piece of gear that Dad carries or that is in the Shed.
 * With fromShed, what he takes off goes into the Shed; otherwise it stays in
 * the bag. Returns false when Dad does not have it.
 */
export function equipGear(state: GameState, itemId: string, fromShed = false): boolean {
  const item = getGear(itemId);
  if (!item) return false;
  const player = state.player;
  const inShed = player.shed.includes(itemId);
  if (!ownsGear(state, itemId)) return false;
  if (!fromShed && inShed && !player.inventory.includes(itemId) && !isEquipped(state, itemId)) return false;

  const slot = item.kind as GearSlot;
  const previous = slot === "weapon" ? player.equipment.weaponId : player.equipment.armorId;
  if (previous === itemId) return true;

  if (inShed) {
    player.shed = player.shed.filter((id) => id !== itemId);
    if (!player.inventory.includes(itemId)) player.inventory.push(itemId);
  }
  if (itemId !== INNATE_WEAPON && !player.inventory.includes(itemId)) player.inventory.push(itemId);

  if (slot === "weapon") player.equipment.weaponId = itemId;
  else player.equipment.armorId = itemId;

  if (previous && previous !== INNATE_WEAPON) {
    if (fromShed) {
      player.inventory = player.inventory.filter((id) => id !== previous);
      if (!player.shed.includes(previous)) player.shed.push(previous);
    } else if (!player.inventory.includes(previous)) {
      player.inventory.push(previous);
    }
  }
  return true;
}

/**
 * Dad is home: every weapon and armor in the bag that he is not wearing goes
 * to the Shed. Returns the items moved, in bag order.
 */
export function stashSpareGear(state: GameState): ItemDefinition[] {
  const player = state.player;
  const moved: ItemDefinition[] = [];
  const keep: string[] = [];
  for (const id of player.inventory) {
    const gear = getGear(id);
    if (!gear || isEquipped(state, id)) {
      keep.push(id);
      continue;
    }
    if (id !== INNATE_WEAPON && !player.shed.includes(id)) {
      player.shed.push(id);
      moved.push(gear);
    }
  }
  player.inventory = keep;
  return moved;
}

/**
 * Save repair: equipped gear belongs in the bag, the Shed exists, nothing is
 * both in the bag and in the Shed, and the starting cardigan is never lost
 * (older versions dropped it when Dad put on better armor).
 */
export function normalizeGear(state: GameState): void {
  const player = state.player;
  player.shed ??= [];
  for (const id of equippedIds(state)) {
    if (id && id !== INNATE_WEAPON && !player.inventory.includes(id)) player.inventory.push(id);
  }
  player.shed = [...new Set(player.shed)].filter((id) => !player.inventory.includes(id) && id !== INNATE_WEAPON);
  // The bag holds one of each gear item (the old shop could not double up either).
  const seen = new Set<string>();
  player.inventory = player.inventory.filter((id) => {
    if (!isGear(id)) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  if (!ownsGear(state, "dads-cardigan")) player.shed.push("dads-cardigan");
}

// ── What gear does ──────────────────────────────────────────────────────────

export interface GearStatLine {
  stat: "ATK" | "DEF";
  current: number;
  next: number;
}

/** ATK = STR + weapon power. DEF = base defense + armor (as on the Character page). */
export function attackWith(state: GameState, weaponId: string): number {
  return state.player.strength + (getGear(weaponId)?.power ?? 0);
}

export function defenseWith(state: GameState, armorId: string): number {
  return state.player.defense + (getGear(armorId)?.defense ?? 0);
}

/** The stat this gear changes, now and if Dad wore it instead. */
export function gearStatLine(state: GameState, itemId: string): GearStatLine | undefined {
  const item = getGear(itemId);
  if (!item) return undefined;
  const { weaponId, armorId } = state.player.equipment;
  return item.kind === "weapon"
    ? { stat: "ATK", current: attackWith(state, weaponId), next: attackWith(state, itemId) }
    : { stat: "DEF", current: defenseWith(state, armorId), next: defenseWith(state, itemId) };
}

/** "ATK 14>18 +4", or "ATK 14 (ON)" for what Dad already wears. */
export function formatStatLine(state: GameState, itemId: string): string {
  const line = gearStatLine(state, itemId);
  if (!line) return "";
  if (isEquipped(state, itemId)) return `${line.stat} ${line.current} (ON)`;
  const delta = line.next - line.current;
  const sign = delta > 0 ? "+" : delta < 0 ? "-" : "+";
  return `${line.stat} ${line.current}>${line.next} ${sign}${Math.abs(delta)}`;
}

/**
 * Special abilities, read from the data so they stay true when numbers change:
 * - the item's own "special" text,
 * - enemies whose fight damage is tuned well above or below the default for
 *   this weapon (enemies.json damageByWeapon),
 * - boss modifiers that check for this item (items / equipped conditions).
 */
export function gearSpecials(itemId: string): string[] {
  const item = getGear(itemId);
  if (!item) return [];
  const lines: string[] = [];
  if (item.special) lines.push(item.special);

  const good: string[] = [];
  const bad: string[] = [];
  const softens: string[] = [];
  for (const enemy of enemies) {
    const fight = enemy.actionResponses.fight;
    const tuned = fight?.damageByWeapon?.[itemId];
    if (fight && tuned !== undefined && fight.damage > 0) {
      const ratio = tuned / fight.damage;
      if (ratio >= GOOD_RATIO) good.push(enemyLabel(enemy));
      else if (ratio <= BAD_RATIO) bad.push(enemyLabel(enemy));
    }
    if (enemy.modifiers?.some((modifier) => mentionsItem(modifier.when, itemId))) softens.push(enemyLabel(enemy));
  }
  if (good.length) lines.push(`GOOD VS ${good.join(", ")}`);
  if (softens.length) lines.push(`WEAKENS ${softens.join(", ")}`);
  if (bad.length) lines.push(`BAD VS ${bad.join(", ")}`);
  return lines;
}

function enemyLabel(enemy: EnemyDefinition): string {
  return enemy.name;
}

function mentionsItem(condition: unknown, itemId: string): boolean {
  if (!condition || typeof condition !== "object") return false;
  const record = condition as Record<string, unknown>;
  for (const key of ["items", "equipped"]) {
    const list = record[key];
    if (Array.isArray(list) && list.includes(itemId)) return true;
  }
  const nested = [...(Array.isArray(record.any) ? record.any : []), record.not];
  return nested.some((child) => mentionsItem(child, itemId));
}

/** Stat line plus specials, for the shop, the Equip page and the Shed. */
export function describeGear(state: GameState, itemId: string): string {
  return [formatStatLine(state, itemId), ...gearSpecials(itemId)].filter(Boolean).join("\n");
}
