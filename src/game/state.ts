/** Quest step ids live in src/data/quests/*.json. */
export type QuestStepId = string;

export interface QuestProgress {
  questId: string;
  activeStepId: QuestStepId;
  completedStepIds: QuestStepId[];
}

export interface PlayerState {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  dadPoints: number;
  maxDadPoints: number;
  strength: number;
  agility: number;
  defense: number;
  cash: number;
  xp: number;
  inventory: string[];
  /** Lasting status effects (see status.ts), e.g. "itchy". */
  status: string[];
  equipment: {
    weaponId: string;
    armorId: string;
  };
  /** Weapons and armor stored at home (see gear.ts). */
  shed: string[];
}

/**
 * Story flags. Quest data can read and write any flag name, so this is an open
 * map. Unknown flags read as undefined (false).
 */
export type GameFlags = Record<string, boolean>;

/** The field scene Dad was last in, and the door he came in by. Continue resumes there. */
export interface SavedLocation {
  scene: string;
  spawn?: string;
}

export interface GameState {
  player: PlayerState;
  quest: QuestProgress;
  flags: GameFlags;
  openedChestIds: string[];
  completedQuestIds: string[];
  location?: SavedLocation;
  /** Dad's joke texts to the kid (see FieldKit.maybeTextKid). */
  dadTexts?: DadTextLog;
}

export interface DadTextLog {
  /** Play time since the last text, in ms. */
  msSince: number;
  /** Rooms entered since the last text. */
  roomsSince: number;
  /** Indexes into dadJokes.json texts already sent this cycle. */
  used: number[];
  /** Milestone flags (dadJokes.json milestones) whose text was already sent. */
  milestones: string[];
}

export function createInitialGameState(): GameState {
  return {
    player: {
      name: "",
      level: 1,
      hp: 24,
      maxHp: 24,
      dadPoints: 8,
      maxDadPoints: 8,
      strength: 8,
      agility: 5,
      defense: 2,
      cash: 12,
      xp: 0,
      inventory: ["dads-cardigan"],
      status: [],
      equipment: {
        weaponId: "two-hands",
        armorId: "dads-cardigan",
      },
      shed: [],
    },
    quest: {
      questId: "fix-dryer",
      activeStepId: "talk-to-wife",
      completedStepIds: [],
    },
    flags: {
      talkedToWife: false,
      inspectedDryer: false,
      foundWrench: false,
      circuitBreakerOff: false,
      bossDefeated: false,
      dryerFixed: false,
      devRandomEncountersDisabled: false,
      basementFirstAidOpened: false,
      visitedHomeDepot: false,
      ownsPlunger: false,
      toiletInspected: false,
      clogBossDefeated: false,
      bathroomFixed: false,
      toiletPaperFound: false,
      rubberDuckFound: false,
    },
    openedChestIds: [],
    completedQuestIds: [],
  };
}

export function completeQuestStep(state: GameState, stepId: QuestStepId): void {
  if (!state.quest.completedStepIds.includes(stepId)) {
    state.quest.completedStepIds.push(stepId);
  }
}

export function setActiveQuestStep(state: GameState, stepId: QuestStepId): void {
  state.quest.activeStepId = stepId;
}
