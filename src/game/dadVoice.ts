import { dialogue } from "./content";
import { random } from "./engine/rng";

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
 * 30% of the time pulls a movie quote from any context instead,
 * keeping the battle banter fresh across longer fights.
 */
export function getDadCombatLine(mood: string): string {
  if (random() < 0.3) {
    if (allMovieQuotes.length > 0) return pickFresh(allMovieQuotes);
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
