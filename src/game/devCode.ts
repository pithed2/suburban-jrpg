/**
 * Secret code that opens the dev menu (DevMenuScene).
 *
 * Keyboard: Up Up Down Down Left Right Left Right B A.
 * Touch pad: the same on the d-pad, then the B and A buttons. The pad sends
 *           Escape for B and Space for A, so those count as B and A too.
 * Swipes:   swipe Up Up Down Down Left Right Left Right on the game, then tap twice.
 *
 * The code only works where a scene allows it (allowDevCode): the title card,
 * the opening monologue, name entry, and the M menu while it is open. Each
 * input must come within MAX_GAP_MS of the one before, so normal play cannot
 * open it by accident.
 */
import type Phaser from "phaser";

export type CodeToken = "U" | "D" | "L" | "R" | "B" | "A" | "T";

export const KEYBOARD_CODE: CodeToken[] = ["U", "U", "D", "D", "L", "R", "L", "R", "B", "A"];
export const TOUCH_CODE: CodeToken[] = ["U", "U", "D", "D", "L", "R", "L", "R", "T", "T"];
export const MAX_GAP_MS = 2500;

/** Swipe and tap sizes, in CSS pixels on the screen. */
const SWIPE_MIN_PX = 30;
const SWIPE_MAX_MS = 800;
const TAP_MAX_PX = 12;
const TAP_MAX_MS = 350;

/** Tracks progress through one code. No DOM or Phaser, so it is testable headless. */
export class CodeMatcher {
  private index = 0;
  private lastAt = -Infinity;

  constructor(private readonly code: CodeToken[], private readonly maxGapMs = MAX_GAP_MS) {}

  /** Feeds one input. Returns true when it completes the code. */
  push(token: CodeToken, at: number): boolean {
    if (at - this.lastAt > this.maxGapMs) this.index = 0;
    this.lastAt = at;

    if (this.code[this.index] === token) {
      this.index += 1;
    } else {
      // Keep the longest tail of what was typed that still starts the code,
      // so "U U U D D ..." works.
      const typed = [...this.code.slice(0, this.index), token];
      let keep = Math.min(typed.length, this.code.length - 1);
      while (keep > 0 && !typed.slice(typed.length - keep).every((t, i) => t === this.code[i])) keep -= 1;
      this.index = keep;
    }

    if (this.index === this.code.length) {
      this.index = 0;
      return true;
    }
    return false;
  }

  /** How far into the code the last input got. */
  get progress(): number {
    return this.index;
  }

  reset(): void {
    this.index = 0;
  }
}

/** Turns one pointer gesture into a code token, or null if it is neither a swipe nor a tap. */
export function gestureToken(dx: number, dy: number, ms: number): CodeToken | null {
  const distance = Math.hypot(dx, dy);
  if (distance <= TAP_MAX_PX) return ms <= TAP_MAX_MS ? "T" : null;
  if (distance < SWIPE_MIN_PX || ms > SWIPE_MAX_MS) return null;
  if (Math.abs(dx) > Math.abs(dy) * 1.5) return dx > 0 ? "R" : "L";
  if (Math.abs(dy) > Math.abs(dx) * 1.5) return dy > 0 ? "D" : "U";
  return null; // diagonal
}

const KEY_TOKENS: Record<string, CodeToken> = {
  ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R", KeyB: "B", KeyA: "A",
  // On-screen pad buttons (src/game/touchPad.ts): B sends Escape, A sends Space.
  Escape: "B", Space: "A",
};

const gates = new Map<Phaser.Scene, () => boolean>();

/** Lets the code work while `when()` is true and the scene is running. Cleared on shutdown. */
export function allowDevCode(scene: Phaser.Scene, when: () => boolean = () => true): void {
  gates.set(scene, when);
  scene.events.once("shutdown", () => gates.delete(scene));
  scene.events.once("destroy", () => gates.delete(scene));
}

function codeAllowed(): boolean {
  for (const [scene, when] of gates) {
    if (scene.sys.isActive() && when()) return true;
  }
  return false;
}

/** Call once, after the game exists. `open` runs when a code completes. */
export function installDevCode(game: Phaser.Game, open: () => void): void {
  const keys = new CodeMatcher(KEYBOARD_CODE);
  const touch = new CodeMatcher(TOUCH_CODE);

  // Capture phase on window runs before Phaser's own listener, so B and A
  // can be kept away from scenes that type letters (name entry).
  window.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    const token = KEY_TOKENS[event.code];
    if (!token || !codeAllowed()) {
      keys.reset();
      return;
    }
    const done = keys.push(token, event.timeStamp);
    // Keep the last two presses from also typing a letter, closing a window
    // or advancing the intro.
    if ((token === "B" || token === "A") && (done || keys.progress > 8)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    if (done) open();
  }, { capture: true });

  const canvas = game.canvas;
  let start: { x: number; y: number; at: number; id: number } | undefined;
  canvas.addEventListener("pointerdown", (event) => {
    start = { x: event.clientX, y: event.clientY, at: event.timeStamp, id: event.pointerId };
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!start || start.id !== event.pointerId) return;
    const token = gestureToken(event.clientX - start.x, event.clientY - start.y, event.timeStamp - start.at);
    start = undefined;
    if (!token || !codeAllowed()) {
      touch.reset();
      return;
    }
    if (touch.push(token, event.timeStamp)) open();
  });
  canvas.addEventListener("pointercancel", () => { start = undefined; });
}
