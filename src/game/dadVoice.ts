import { dialogue } from "./content";
import { random } from "./engine/rng";
import dadJokes from "../data/dadJokes.json";

type DadDialogue = Record<string, Record<string, string[]>>;
type DadBrainDialogue = Record<string, string[]>;
type MovieQuotes = Record<string, string[]>;
type EnemyBanter = Record<string, string[]>;

const dadDialogue = dialogue.dad as DadDialogue | undefined;
const dadBrainDialogue = dialogue.dadBrain as DadBrainDialogue | undefined;
const movieQuotes = dialogue.movieQuotes as MovieQuotes | undefined;
const enemyBanter = dialogue.enemyBanter as EnemyBanter | undefined;
const allMovieQuotes = Object.values(movieQuotes ?? {}).flat();

/**
 * Shuffle-bag picks: every line in a pool is used once before any line
 * repeats, and a refill never starts with the line that was just shown.
 */
const bags = new Map<readonly string[], string[]>();
const lastPicked = new Map<readonly string[], string>();

function pickFresh(pool: readonly string[]): string {
  let bag = bags.get(pool);

  if (!bag || bag.length === 0) {
    bag = [...pool];
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    const last = lastPicked.get(pool);
    if (bag.length > 1 && bag[bag.length - 1] === last) {
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    bags.set(pool, bag);
  }

  const line = bag.pop()!;
  lastPicked.set(pool, line);
  return line;
}

export function getDadLine(context: string, mood: string): string {
  const pool = dadDialogue?.[context]?.[mood];
  if (!pool || pool.length === 0) return "";
  return pickFresh(pool);
}

export function getDadBrainLine(context: string): string {
  const pool = dadBrainDialogue?.[context];
  if (!pool || pool.length === 0) return "";
  return pickFresh(pool);
}

/** Returns a dryer boss / enemy taunt line for the given enemy id key. */
export function getEnemyBanter(enemyKey: string): string {
  const pool = enemyBanter?.[enemyKey];
  if (!pool || pool.length === 0) return "";
  return pickFresh(pool);
}

/**
 * Returns a Dad combat reaction line for the given mood.
 * 30% of the time pulls a short movie quote (movieQuotes.battle) instead,
 * keeping the battle banter fresh across longer fights.
 */
export function getDadCombatLine(mood: string): string {
  if (random() < 0.3) {
    const pool = movieQuotes?.battle?.length ? movieQuotes.battle : allMovieQuotes;
    if (pool.length > 0) return pickFresh(pool);
  }
  return getDadLine("toEnemy", mood);
}

/**
 * Returns a movie quote appropriate for the given context.
 *
 * Contexts match keys in dialogue.json → movieQuotes:
 *   "findItem"   — Dad opens a chest / picks up an item
 *   "deadEnd"    — Dad explores a dead-end corridor
 *   "ambush"     — Dad gets hit before he can act
 *   "battle"     — short one-liners mixed into combat reactions
 *   "longSpeech" — Dad launches into an extended Princess Bride monologue
 */
export function getDadMovieQuote(context: string): string {
  const pool = movieQuotes?.[context];
  if (!pool || pool.length === 0) {
    if (allMovieQuotes.length === 0) return "";
    return pickFresh(allMovieQuotes);
  }
  return pickFresh(pool);
}

// ── Dad jokes ───────────────────────────────────────────────────────────────
// src/data/dadJokes.json: texts Dad sends Noah and Emma in the field, and the
// one-liners the Dad Joke skill tells in battle.

export interface DadTextRules {
  afterQuest: string;
  minMinutes: number;
  minRooms: number;
  chance: number;
  reactionChance: number;
  signoff: string;
}

export const dadTextRules = dadJokes.textRules as DadTextRules;
const dadTexts = dadJokes.texts as [string, string, string, string][];

/** A one-liner for the Dad Joke battle skill. */
export function getBattleDadJoke(): string {
  return dadJokes.battle.length ? pickFresh(dadJokes.battle) : "";
}

/**
 * Picks the next text joke. `used` is the saved list of joke indexes already
 * sent; every joke is sent once before any repeats. Mutates `used`.
 */
export function pickDadText(used: number[]): { lines: [string, string][] } {
  // New cycle: forget all but the last one, so it can't come up twice in a row.
  if (used.length >= dadTexts.length) used.splice(0, used.length - 1);
  const open = dadTexts.map((_, i) => i).filter((i) => !used.includes(i));
  const index = open[Math.floor(random() * open.length)];
  used.push(index);
  const [setup, reply, punch, to] = dadTexts[index];
  const kid = `${to.toUpperCase()} (TEXT)`;
  const lines: [string, string][] = [
    ["DAD (TEXT)", setup],
    [kid, reply],
    ["DAD (TEXT)", `${punch} ${dadTextRules.signoff}`],
  ];
  // Reactions are written for the kids ("Mom says stop.").
  if (to !== "wife" && random() < dadTextRules.reactionChance) lines.push([kid, pickFresh(dadJokes.reactions)]);
  return { lines };
}

export interface DadMilestoneText {
  flag: string;
  lines: [string, string][];
}

/** Fixed texts sent once, right after a story flag (a boss win) is set. */
export const dadMilestoneTexts = (dadJokes.milestones ?? []) as DadMilestoneText[];
