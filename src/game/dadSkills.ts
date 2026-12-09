import skillsData from "../data/skills.json";
import { matches, type Condition } from "./engine/conditions";
import type { GameState } from "./state";

export type DadSkillKind = "damage" | "heal";

export interface DadSkillDefinition {
  id: string;
  name: string;
  levelRequired: number;
  cost: number;
  kind: DadSkillKind;
  /**
   * Damage skills: fixed damage range (Dragon Warrior style). A skill hits as
   * hard the day Dad learns it as it ever will; only an enemy's skillMultiplier
   * (enemies.json) changes it.
   */
  damageMin?: number;
  damageMax?: number;
  /** Heal skills: HP restored range. */
  healMin?: number;
  healMax?: number;
  /** Extra unlock rule on top of the level (e.g. Call Dave needs Dave's favor). */
  when?: Condition;
  /** Battle lines for this skill, used in place of the enemy's dadSkill line. */
  messages?: string[];
}

export const DAD_SKILLS = skillsData as DadSkillDefinition[];

/** Skills Dad has at this level. With a state, skills whose `when` fails are left out. */
export function getUnlockedDadSkills(level: number, state?: GameState): DadSkillDefinition[] {
  return DAD_SKILLS.filter((skill) => skill.levelRequired <= level && (!state || matches(state, skill.when)));
}

export function getDadSkillLearnedAtLevel(newLevel: number, oldLevel: number, state?: GameState): DadSkillDefinition | undefined {
  return DAD_SKILLS.find((skill) => skill.levelRequired > oldLevel && skill.levelRequired <= newLevel && (!state || matches(state, skill.when)));
}

/**
 * Dad doesn't pick a spell from a menu — he instinctively does the right thing.
 * Heal when hurt (if he's learned to), otherwise his strongest affordable attack.
 */
export function chooseDadSkill(state: GameState): DadSkillDefinition {
  const unlocked = getUnlockedDadSkills(state.player.level, state)
    .filter((skill) => state.player.dadPoints >= skill.cost);

  if (unlocked.length === 0) {
    return DAD_SKILLS[0];
  }

  const hpRatio = state.player.hp / state.player.maxHp;
  const healSkill = [...unlocked].reverse().find((skill) => skill.kind === "heal");
  if (hpRatio < 0.45 && healSkill) {
    return healSkill;
  }

  const damageSkills = unlocked.filter((skill) => skill.kind === "damage");
  return damageSkills[damageSkills.length - 1] ?? unlocked[unlocked.length - 1];
}
