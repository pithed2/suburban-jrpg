import dialogueData from "../data/dialogue.json";
import enemiesData from "../data/enemies.json";
import itemsData from "../data/items.json";
import { areas as areaList } from "./areaData";
import type { Condition } from "./engine/conditions";
import type { ScriptEvents, HotspotDefinition } from "./engine/script";

export type DialogueKey = keyof typeof dialogueData;

export interface EnemyDefinition {
  id: string;
  name: string;
  battleTexture?: string;
  level: number;
  hp: number;
  attack: number;
  agility?: number;
  dodgeChance?: number;
  xpReward: number;
  cashReward: number;
  emotionalMeaning: string;
  attackPattern: EnemyAttack[];
  actionResponses: EnemyActionResponses;
  initiative: EnemyInitiative;
  /** Bosses get boss music, cannot be skipped by encounter cooldowns, etc. */
  boss?: boolean;
  /** Track id from src/data/music.json for this fight. Bosses set one; others use the area battle track. */
  music?: string;
  /**
   * Multiplies Dad Skill damage. Keys are skill ids, or "*" for every skill.
   * Above 1 is a weakness (dandelion vs sighs: 2), below 1 a resistance
   * (lucky clover vs everything: 0.25). Omitted means 1.
   */
  skillMultiplier?: Record<string, number>;
  /** Chance per enemy turn that it runs off instead of attacking (no reward). */
  fleeChance?: number;
  /** A hit from this enemy can leave a lasting status (see status.ts). */
  inflicts?: { status: string; chance: number };
  fleeMessage?: string;
  /** dialogue.json enemyBanter key used after the enemy's turn. */
  banter?: string;
  /** dialogue.json dad.toEnemy mood used when the battle starts. */
  battleStartMood?: string;
  /** Fixed run chance (0-1). Without it the agility formula applies. */
  runChance?: number;
  runMessages?: { success?: string; fail?: string };
  /** Look of the enemy window. */
  battleView?: BattleView;
  /** Items the enemy may leave behind. Each entry rolls on its own. */
  drops?: Array<{ item: string; chance: number }>;
  /**
   * State-dependent changes, checked in order. Every matching modifier
   * applies; later ones override earlier ones field by field. This is how a
   * side-quest item or a switch makes a boss beatable.
   */
  modifiers?: EnemyModifier[];
  /**
   * Mid-fight changes, in order. Each starts once, the first time the enemy's
   * HP falls to `atHpFraction` of max or below after one of Dad's hits.
   * Example: the Downspout Hydra loses a head, then grows it back.
   */
  phases?: EnemyPhase[];
  /**
   * A counter that goes up by one each enemy turn. When it reaches `every`,
   * the enemy uses `attack` in place of its pattern and the counter starts
   * again. The battle text shows the counter. Example: The Tank's relief valve.
   */
  pressure?: EnemyPressure;
}

export interface EnemyPressure {
  /** Enemy turns per big attack. 5 means turns 5, 10, 15... */
  every: number;
  /** The big attack. */
  attack: EnemyAttack;
  /** Counter label in the battle text, e.g. "PRESSURE". */
  gauge?: string;
  /** Extra line on the turn before the big attack. */
  warn?: string;
}

export interface EnemyPhase {
  /** 0-1. The phase starts when HP is at or below this share of max HP. */
  atHpFraction: number;
  /** Battle line when the phase starts. */
  message: string;
  /** Replaces the attack pattern from now on (modifier scales still apply). */
  attackPattern?: EnemyAttack[];
  /** Texture key for the enemy from now on (loaded in BootScene). */
  texture?: string;
  /** HP the enemy gets back (capped at max). */
  heal?: number;
  /** New `pressure.every` from now on (the counter keeps its value). */
  pressureEvery?: number;
}

export interface BattleView {
  /** Hex color of the enemy window, e.g. "#000000". */
  backdrop?: string;
  /** Legacy squash-to-fit size. Leave unset for v1.4 sprites, which draw at native size. */
  width?: number;
  height?: number;
  y?: number;
  /**
   * Hex tint for enemies that share art, e.g. "#ffd54a". Tints break the NES palette;
   * prefer a palette-swapped texture (scripts/art/enemy_variants.py).
   */
  tint?: string;
}

export interface EnemyModifier {
  when: Condition;
  /** Optional line shown when the battle starts and this modifier is active. */
  startMessage?: string;
  attackPattern?: EnemyAttack[];
  /** Multiplies enemy damage to Dad. */
  attackScale?: number;
  /** Multiplies the enemy defense used by Fight. */
  defenseScale?: number;
  /** Multiplies Dad's final damage (Fight and damage skills). */
  heroDamageScale?: number;
  runChance?: number;
  runMessages?: { success?: string; fail?: string };
  banter?: string;
  /** Turns off the enemy's `pressure` counter (no big attack). */
  noPressure?: boolean;
}

export interface EnemyAttack {
  message: string;
  /** Who does it, in place of the enemy name (the Hydra's heads: "The Left Head"). */
  actor?: string;
  damage: number;
  /** When both are set, the listed damage is rolled in [damageMin, damageMax]. */
  damageMin?: number;
  damageMax?: number;
}

export interface EnemyActionResponse {
  damage: number;
  damageByWeapon?: Record<string, number>;
  message: string;
  effectLabel?: string;
}

export interface EnemyActionResponses {
  fight: EnemyActionResponse;
  dadSkill: EnemyActionResponse;
}

export interface EnemyInitiative {
  baseAmbushChance: number;
  levelAdvantageBonus: number;
  maxAmbushChance: number;
  ambushMessage: string;
}

export interface AreaDefinition {
  id: string;
  label: string;
  /** Quest bar prefix (hold Q). "countdown" shows the quest's countdown label. */
  hud?: string;
  /** Item ids sold here, in menu order. */
  shop?: string[];
  /** Where Dad goes after a "home" action. Defeats use DEFEAT_RESPAWN. */
  returnTo: { scene: string; spawn?: string };
  /** Default enemy window color for battles in this area. */
  backdrop?: string;
  /** Track id from src/data/music.json played while walking here. */
  music?: string;
  /** Track for regular (non-boss) fights here. Default "battle". */
  battleMusic?: string;
  randomEncounters?: RandomEncounterDefinition;
  /** Interaction spots, checked in order. */
  hotspots?: HotspotDefinition[];
  /** Area-wide events. Quest files can override any key. */
  events?: ScriptEvents;
  /** Dad is home here: spare weapons and armor go to the Shed on entry. */
  home?: boolean;
}

export interface RandomEncounterDefinition {
  enabled: boolean;
  /** World pixels walked between rolls (16 = one tile). */
  stepDistance: number;
  baseChance: number;
  cooldownRolls: number;
  /** No encounters while this passes. */
  disabledWhen?: Condition;
  introMessages: string[];
  entries: RandomEncounterEntry[];
}

export interface RandomEncounterEntry {
  enemyId: string;
  weight: number;
  minPlayerLevel?: number;
  maxPlayerLevel?: number;
  /** Entry only rolls while this passes. */
  when?: Condition;
  /**
   * Entry only rolls while Dad stands inside one of these [col0, row0, col1, row1]
   * rectangles (inclusive). Use it for deeper, tougher zones.
   */
  regions?: Array<[number, number, number, number]>;
  /** Per-enemy intro lines. Falls back to the area's introMessages if absent. */
  introMessages?: string[];
}

export interface ItemDefinition {
  id: string;
  name: string;
  kind: string;
  heal?: number;
  restoreDp?: number;
  power?: number;
  defense?: number;
  price?: number;
  battleMessage?: string;
  battleMessages?: string[];
  /** Consumables: status ids this item cures, e.g. ["itchy"]. */
  cures?: string[];
  cureMessage?: string;
  /** Weapons and armor: a special ability, shown in the shop, Equip page and Shed. */
  special?: string;
  /** Shop only: the Dome Hepot app review (LEFT/RIGHT in the shop). */
  review?: { stars: number; text: string; by: string };
  description: string;
}

/**
 * Where Dad wakes up after any defeat: the living room, next to the wife, like
 * Dragon Warrior sending you back to the king. The defeat text (recliner, wife
 * asking why he is in the chair) is written for this spot, so it is the same
 * for every area. Walking out through an exit still uses the area's returnTo.
 */
export const DEFEAT_RESPAWN = { scene: "NeighborhoodScene", spawn: "recliner" } as const;

export const dialogue = dialogueData;
export const enemies = enemiesData as EnemyDefinition[];
export const items = itemsData as ItemDefinition[];
export const areas = areaList;

export function getArea(areaId: string): AreaDefinition {
  const area = areas.find((candidate) => candidate.id === areaId);
  if (!area) throw new Error(`Missing area definition: ${areaId}`);
  return area;
}

export function getEnemy(enemyId: string): EnemyDefinition {
  const enemy = enemies.find((candidate) => candidate.id === enemyId);
  if (!enemy) throw new Error(`Missing enemy definition: ${enemyId}`);
  return enemy;
}

export function getItem(itemId: string): ItemDefinition | undefined {
  return items.find((candidate) => candidate.id === itemId);
}
