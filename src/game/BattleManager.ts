import { getItem, type EnemyActionResponse, type EnemyAttack, type EnemyDefinition, type EnemyModifier, type EnemyPhase, type EnemyPressure } from "./content";
import { getBattleDadJoke } from "./dadVoice";
import { chooseDadSkill, getUnlockedDadSkills, type DadSkillDefinition } from "./dadSkills";
import {
  applyExperienceAndLevelUps,
  getSkillMultiplier,
  rollDadSkillDamage,
  rollEnemyDamage,
  rollHealing,
  rollHeroDamage,
  rollRunSuccess,
} from "./dragonWarriorMath";
import { matches } from "./engine/conditions";
import { clamp, pick, random, randomInt } from "./engine/rng";
import { useConsumable } from "./itemUse";
import { addStatus, hasStatus, STATUSES, WOBBLY_WHIFF_CHANCE, type StatusId } from "./status";
import type { GameState } from "./state";

export interface BattleSnapshot {
  enemy: EnemyDefinition;
  enemyHp: number;
  enemyMaxHp: number;
  heroHp: number;
  heroMaxHp: number;
}

export interface BattleTurnResult extends BattleSnapshot {
  message: string;
  victory: boolean;
  escaped?: boolean;
  xpReward?: number;
  cashReward?: number;
  leveledUp?: boolean;
  /** Phases that started on this hit, in order (see EnemyDefinition.phases). */
  phases?: EnemyPhase[];
}

export interface EnemyTurnResult extends BattleSnapshot {
  message: string;
  defeated: boolean;
  /** The enemy ran off. The battle ends with no reward. */
  fled?: boolean;
}

export interface BattleStartResult extends BattleSnapshot {
  ambushed: boolean;
  message?: string;
  defeated?: boolean;
  /** Lines from active modifiers, e.g. "The coil is powered down." */
  modifierMessages: string[];
}

/** The enemy as it fights right now: base data plus every active modifier. */
export interface ResolvedEnemy {
  attackPattern: EnemyAttack[];
  attackScale: number;
  defenseScale: number;
  heroDamageScale: number;
  runChance?: number;
  runMessages: { success?: string; fail?: string };
  banter?: string;
  startMessages: string[];
  /** The pressure counter, unless a modifier turned it off. */
  pressure?: EnemyPressure;
}

export function resolveEnemy(enemy: EnemyDefinition, state: GameState): ResolvedEnemy {
  const resolved: ResolvedEnemy = {
    attackPattern: enemy.attackPattern,
    attackScale: 1,
    defenseScale: 1,
    heroDamageScale: 1,
    runChance: enemy.runChance,
    runMessages: { ...enemy.runMessages },
    banter: enemy.banter,
    startMessages: [],
    pressure: enemy.pressure ? { ...enemy.pressure } : undefined,
  };

  for (const modifier of enemy.modifiers ?? []) {
    if (!matches(state, modifier.when)) continue;
    applyModifier(resolved, modifier);
  }

  return resolved;
}

function applyModifier(target: ResolvedEnemy, modifier: EnemyModifier): void {
  if (modifier.attackPattern) target.attackPattern = modifier.attackPattern;
  if (modifier.attackScale !== undefined) target.attackScale *= modifier.attackScale;
  if (modifier.defenseScale !== undefined) target.defenseScale *= modifier.defenseScale;
  if (modifier.heroDamageScale !== undefined) target.heroDamageScale *= modifier.heroDamageScale;
  if (modifier.runChance !== undefined) target.runChance = modifier.runChance;
  if (modifier.runMessages) target.runMessages = { ...target.runMessages, ...modifier.runMessages };
  if (modifier.banter) target.banter = modifier.banter;
  if (modifier.startMessage) target.startMessages.push(modifier.startMessage);
  if (modifier.noPressure) target.pressure = undefined;
}

/**
 * Turn logic for one battle. No Phaser and no drawing: BattleScene draws it,
 * and the balance simulator runs it headless.
 */
export class BattleManager {
  private enemy?: EnemyDefinition;
  private resolved?: ResolvedEnemy;
  private enemyHp = 0;
  /** Index of the next phase that can start. */
  private nextPhase = 0;
  /** Enemy turns since the last pressure attack (see EnemyDefinition.pressure). */
  private pressureTurns = 0;
  /** Wobbly at the start of this fight: it applies now and wears off after. */
  private wobblyThisFight = false;

  /** True when Dad entered this fight off balance (BattleScene clears it after). */
  get startedWobbly(): boolean {
    return this.wobblyThisFight;
  }

  start(enemy: EnemyDefinition, state: GameState): BattleStartResult {
    this.enemy = enemy;
    this.wobblyThisFight = hasStatus(state, "wobbly");
    this.enemyHp = enemy.hp;
    this.nextPhase = 0;
    this.pressureTurns = 0;
    this.resolved = resolveEnemy(enemy, state);
    const modifierMessages = this.resolved.startMessages;
    const ambushChance = this.getAmbushChance(enemy, state);

    if (random() < ambushChance) {
      const enemyTurn = this.useEnemyTurn(state);

      return {
        ...enemyTurn,
        ambushed: true,
        message: `${enemy.initiative.ambushMessage}\n${enemyTurn.message}`,
        modifierMessages,
      };
    }

    return {
      ...this.getSnapshot(state),
      ambushed: false,
      modifierMessages,
    };
  }

  get banter(): string | undefined {
    return this.resolved?.banter;
  }

  useFight(state: GameState): BattleTurnResult {
    return this.resolveHeroAction(state, "fight");
  }

  /** Uses the chosen skill, or picks one automatically when no id is given (balance sim). */
  useDadSkill(state: GameState, skillId?: string): BattleTurnResult {
    const chosen = skillId
      ? getUnlockedDadSkills(state.player.level, state).find((candidate) => candidate.id === skillId)
      : undefined;
    const skill = chosen ?? chooseDadSkill(state);

    if (state.player.dadPoints < skill.cost) {
      return {
        ...this.getSnapshot(state),
        message: "Dad reaches for inner calm.\nNot enough Dad Points.",
        victory: false,
      };
    }

    state.player.dadPoints -= skill.cost;

    if (skill.kind === "heal") {
      const healing = rollHealing(skill.healMin ?? 10, skill.healMax ?? 16);
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + healing);
      return {
        ...this.getSnapshot(state),
        message: `Dad uses ${skill.name}.\nHP restored by ${healing}.`,
        victory: false,
      };
    }

    return this.resolveHeroAction(state, "dadSkill", skill);
  }

  useItem(state: GameState, itemId: string | undefined): BattleTurnResult {
    return {
      ...this.getSnapshot(state),
      message: useConsumable(state, itemId ?? "", true).message,
      victory: false,
    };
  }

  useRun(state: GameState): BattleTurnResult {
    const enemy = this.requireEnemy();
    const resolved = this.requireResolved();

    if (rollRunSuccess(state, enemy, resolved.runChance)) {
      return {
        ...this.getSnapshot(state),
        message: resolved.runMessages.success ?? "Dad backs away with heroic caution.\nThe threat loses interest.",
        victory: false,
        escaped: true,
      };
    }

    return {
      ...this.getSnapshot(state),
      message: resolved.runMessages.fail ?? "Dad looks for a clean exit.\nNo dice.",
      victory: false,
    };
  }

  useEnemyTurn(state: GameState): EnemyTurnResult {
    const enemy = this.requireEnemy();

    if (enemy.fleeChance && random() < enemy.fleeChance) {
      return {
        ...this.getSnapshot(state),
        message: enemy.fleeMessage ?? `${enemy.name} slips away.`,
        defeated: false,
        fled: true,
      };
    }

    const pressure = this.requireResolved().pressure;
    let attack = pick(this.requireResolved().attackPattern);
    let gauge = "";
    if (pressure) {
      this.pressureTurns += 1;
      if (this.pressureTurns >= pressure.every) {
        attack = pressure.attack;
        this.pressureTurns = 0;
      }
      if (this.pressureTurns === pressure.every - 1 && pressure.warn) gauge = `\n${pressure.warn}`;
    }
    const damage = this.applyEnemyAttack(state, enemy, attack);
    const inflicted = this.rollInflict(state);

    return {
      ...this.getSnapshot(state),
      message: `${attack.actor ?? enemy.name} ${attack.message}.\n${damage} damage.${inflicted ? `\n${inflicted}` : ""}${state.player.hp > 0 ? gauge : ""}`,
      defeated: state.player.hp <= 0,
    };
  }

  /** Pressure counter for the enemy panel, e.g. "PRESSURE 3/5". Undefined without one. */
  get pressureGauge(): string | undefined {
    const pressure = this.resolved?.pressure;
    return pressure ? `${pressure.gauge ?? "PRESSURE"} ${this.pressureTurns}/${pressure.every}` : undefined;
  }

  /** Maybe leave a lasting status after a hit. Returns the message, if any. */
  private rollInflict(state: GameState): string | undefined {
    const inflicts = this.requireEnemy().inflicts;
    if (!inflicts || state.player.hp <= 0 || random() >= inflicts.chance) return undefined;
    const status = STATUSES[inflicts.status as StatusId];
    if (!status || !addStatus(state, status.id)) return undefined;
    return status.inflictedMessage;
  }

  getSnapshot(state?: GameState): BattleSnapshot {
    const enemy = this.requireEnemy();

    return {
      enemy,
      enemyHp: this.enemyHp,
      enemyMaxHp: enemy.hp,
      heroHp: state?.player.hp ?? 24,
      heroMaxHp: state?.player.maxHp ?? 24,
    };
  }

  private resolveHeroAction(
    state: GameState,
    action: keyof EnemyDefinition["actionResponses"],
    skill?: DadSkillDefinition,
  ): BattleTurnResult {
    const enemy = this.requireEnemy();
    const response = enemy.actionResponses[action];
    const damageRoll = this.getActionDamage(response, action, state, enemy, skill);
    const damage = damageRoll.amount;
    this.enemyHp = Math.max(0, this.enemyHp - damage);
    const actionMessage = damageRoll.wobbled
      ? "Dad is still off balance. The swing goes wide."
      : damageRoll.dodged
      ? `${enemy.name} dodges the attack.`
      : this.formatActionMessage(response, action, state, damage, skill);

    if (this.enemyHp <= 0) {
      state.player.cash += enemy.cashReward;
      const levelUp = applyExperienceAndLevelUps(state, enemy.xpReward);
      const levelUpMessage = levelUp.message ? `\n${levelUp.message}` : "";
      const dropMessage = this.rollDrops(enemy, state);

      return {
        ...this.getSnapshot(state),
        message: `${actionMessage}\n${enemy.name} gives one last ominous click.\nYOU GAINED ${enemy.xpReward} XP.\nDAD LOVE +${enemy.cashReward}.${dropMessage}${levelUpMessage}`,
        victory: true,
        xpReward: enemy.xpReward,
        cashReward: enemy.cashReward,
        leveledUp: levelUp.leveledUp,
      };
    }

    // Snapshot first: the hit message shows the HP before a phase heals.
    const snapshot = this.getSnapshot(state);
    const phases = this.startPhases();
    return {
      ...snapshot,
      message: actionMessage,
      victory: false,
      ...(phases.length ? { phases } : {}),
    };
  }

  /** Starts every phase whose HP line this hit crossed. Returns them in order. */
  private startPhases(): EnemyPhase[] {
    const enemy = this.requireEnemy();
    const resolved = this.requireResolved();
    const started: EnemyPhase[] = [];
    const phases = enemy.phases ?? [];
    while (this.nextPhase < phases.length && this.enemyHp > 0 && this.enemyHp <= phases[this.nextPhase].atHpFraction * enemy.hp) {
      const phase = phases[this.nextPhase];
      this.nextPhase += 1;
      if (phase.attackPattern) resolved.attackPattern = phase.attackPattern;
      if (phase.heal) this.enemyHp = Math.min(enemy.hp, this.enemyHp + phase.heal);
      if (phase.pressureEvery && resolved.pressure) resolved.pressure = { ...resolved.pressure, every: phase.pressureEvery };
      started.push(phase);
    }
    return started;
  }

  private rollDrops(enemy: EnemyDefinition, state: GameState): string {
    const found: string[] = [];
    for (const drop of enemy.drops ?? []) {
      if (random() >= drop.chance) continue;
      state.player.inventory.push(drop.item);
      found.push((getItem(drop.item)?.name ?? drop.item).toUpperCase());
    }
    return found.length ? `\nIT DROPPED ${found.join(" AND ")}!` : "";
  }

  private formatActionMessage(
    response: EnemyActionResponse,
    action: keyof EnemyDefinition["actionResponses"],
    state: GameState,
    damage: number,
    skill?: DadSkillDefinition,
  ): string {
    const weapon = getItem(state.player.equipment.weaponId);
    let message = action === "fight" && weapon
      ? this.getWeaponBattleMessage(weapon, response.message)
      : response.message;

    if (action === "dadSkill" && skill?.id === "dad-joke") {
      const joke = getBattleDadJoke();
      message = joke ? `Dad uses Dad Joke!\n"${joke}"` : `Dad uses Dad Joke! ${message}`;
    } else if (action === "dadSkill" && skill) {
      message = `Dad uses ${skill.name}! ${skill.messages?.length ? pick(skill.messages) : message}`;
    }

    const weakness = action === "dadSkill" && skill ? getSkillMultiplier(skill, this.requireEnemy()) : 1;
    // For skills the label reports the real weakness/resistance; the old flavor
    // labels ("resisted", "vulnerable") no longer matched the damage.
    const label = action !== "dadSkill" ? response.effectLabel
      : weakness > 1 ? "weak to it!" : weakness === 0 ? "no effect" : weakness < 1 ? "resisted" : undefined;
    const effect = label ? ` (${label})` : "";
    return `${message}\n${damage} damage${effect}.`;
  }

  private getWeaponBattleMessage(
    weapon: { battleMessage?: string; battleMessages?: string[] },
    fallback: string,
  ): string {
    if (weapon.battleMessages?.length) {
      return pick(weapon.battleMessages);
    }

    return weapon.battleMessage ?? fallback;
  }

  private getActionDamage(
    response: EnemyActionResponse,
    action: keyof EnemyDefinition["actionResponses"],
    state: GameState,
    enemy: EnemyDefinition,
    skill?: DadSkillDefinition,
  ): { amount: number; dodged: boolean; wobbled?: boolean } {
    const resolved = this.requireResolved();
    const scale = (amount: number) => Math.max(1, Math.round(amount * resolved.heroDamageScale));

    if (action === "fight") {
      if (this.wobblyThisFight && random() < WOBBLY_WHIFF_CHANCE) {
        return { amount: 0, dodged: true, wobbled: true };
      }
      const roll = rollHeroDamage(state, enemy, resolved.defenseScale);
      const tunedDamage = response.damageByWeapon?.[state.player.equipment.weaponId] ?? response.damage;
      return {
        amount: roll.dodged ? 0 : scale(Math.max(1, Math.round((roll.amount + tunedDamage) / 2))),
        dodged: roll.dodged,
      };
    }

    // Skills hit for their fixed range (times any weakness); no level scaling
    // and no per-enemy floor, so a skill is exactly as strong as it says.
    return {
      amount: !skill ? scale(response.damage)
        : getSkillMultiplier(skill, enemy) === 0 ? 0
        : scale(rollDadSkillDamage(skill, enemy)),
      dodged: false,
    };
  }

  private applyEnemyAttack(state: GameState, enemy: EnemyDefinition, attack: EnemyAttack): number {
    const listed = attack.damageMin !== undefined && attack.damageMax !== undefined
      ? randomInt(attack.damageMin, attack.damageMax)
      : attack.damage;
    const raw = rollEnemyDamage(state, enemy, listed);
    const damage = Math.max(1, Math.round(raw * this.requireResolved().attackScale));
    state.player.hp = Math.max(0, state.player.hp - damage);
    return damage;
  }

  private getAmbushChance(enemy: EnemyDefinition, state: GameState): number {
    const levelAdvantage = Math.max(0, enemy.level - state.player.level);
    const rawChance = enemy.initiative.baseAmbushChance +
      levelAdvantage * enemy.initiative.levelAdvantageBonus;

    return clamp(rawChance, 0, enemy.initiative.maxAmbushChance);
  }

  private requireEnemy(): EnemyDefinition {
    if (!this.enemy) {
      throw new Error("Battle has not started.");
    }

    return this.enemy;
  }

  private requireResolved(): ResolvedEnemy {
    if (!this.resolved) {
      throw new Error("Battle has not started.");
    }

    return this.resolved;
  }
}
