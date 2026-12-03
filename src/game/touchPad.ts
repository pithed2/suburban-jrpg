/**
 * touchPad.ts: on-screen d-pad and buttons for phones and tablets.
 * ─────────────────────────────────────────────────────────────────────────────
 * The buttons send the same keyboard events a real keyboard would (arrows,
 * Space, Esc, M, Q), so no scene needs touch code. Phaser reads event.keyCode,
 * which a synthetic KeyboardEvent cannot set in its constructor, so we define it.
 *
 *   D-pad  -> Arrow keys (slide your thumb to change direction)
 *   A      -> Space   (talk, confirm, advance text)
 *   B      -> Escape  (cancel, back)
 *   MENU   -> M
 *   QUEST  -> Q (hold, like the keyboard)
 */

type Dir = "up" | "down" | "left" | "right";

const KEYS: Record<string, { key: string; code: string; keyCode: number }> = {
  up: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
  down: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
  left: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
  right: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
  a: { key: " ", code: "Space", keyCode: 32 },
  b: { key: "Escape", code: "Escape", keyCode: 27 },
  // Multi-character key names so name entry does not type an M or Q.
  menu: { key: "SoftMenu", code: "KeyM", keyCode: 77 },
  quest: { key: "SoftQuest", code: "KeyQ", keyCode: 81 },
};

const held = new Set<string>();
const pressedAt = new Map<string, number>();
// Phaser drops a key press whose keyup lands in the same frame as its keydown
// (Key.onUp clears the "just pressed" flag). A quick thumb tap can be that short,
// so every press lasts at least a few frames.
const MIN_HOLD_MS = 70;
const pendingUp = new Map<string, number>();

function send(type: "keydown" | "keyup", id: string): void {
  const spec = KEYS[id];
  const event = new KeyboardEvent(type, { key: spec.key, code: spec.code, bubbles: true, cancelable: true });
  Object.defineProperty(event, "keyCode", { get: () => spec.keyCode });
  Object.defineProperty(event, "which", { get: () => spec.keyCode });
  // Dispatch on document, like a real key press, so the event passes window
  // in the capture phase first. The dev code (devCode.ts) relies on that to
  // keep its last two presses away from the game.
  document.dispatchEvent(event);
}

function press(id: string): void {
  // Pressed again before a delayed release fired: keep it down instead.
  const pending = pendingUp.get(id);
  if (pending !== undefined) {
    window.clearTimeout(pending);
    pendingUp.delete(id);
    return;
  }
  if (held.has(id)) return;
  held.add(id);
  pressedAt.set(id, performance.now());
  send("keydown", id);
}

function release(id: string): void {
  if (!held.has(id)) return;
  const wait = MIN_HOLD_MS - (performance.now() - (pressedAt.get(id) ?? 0));
  const finish = () => {
    pendingUp.delete(id);
    if (!held.delete(id)) return;
    send("keyup", id);
  };
  if (pendingUp.has(id)) return;
  if (wait > 0) pendingUp.set(id, window.setTimeout(finish, wait));
  else finish();
}

function releaseAll(): void {
  for (const id of [...held]) release(id);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** D-pad: one touch area. The direction follows the thumb from the center. */
function buildDpad(): HTMLElement {
  const pad = el("div", "dpad");
  pad.setAttribute("aria-label", "Direction pad");
  for (const dir of ["up", "left", "right", "down"] as Dir[]) pad.appendChild(el("span", `dpad-arm dpad-${dir}`));
  pad.appendChild(el("span", "dpad-hub"));

  let current: Dir | null = null;
  let pointerId: number | null = null;

  const setDir = (dir: Dir | null) => {
    if (dir === current) return;
    if (current) {
      release(current);
      pad.classList.remove(`on-${current}`);
    }
    current = dir;
    if (dir) {
      press(dir);
      pad.classList.add(`on-${dir}`);
    }
  };

  const dirAt = (e: PointerEvent): Dir | null => {
    const r = pad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.12) return current; // dead zone keeps the last direction
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
  };

  pad.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    pointerId = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    setDir(dirAt(e));
  });
  pad.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointerId) return;
    setDir(dirAt(e));
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    setDir(null);
  };
  pad.addEventListener("pointerup", end);
  pad.addEventListener("pointercancel", end);
  pad.addEventListener("lostpointercapture", end);
  return pad;
}

function buildButton(id: string, label: string, className: string): HTMLElement {
  const button = el("button", `pad-btn ${className}`, label);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    button.classList.add("on");
    press(id);
  });
  const up = () => {
    button.classList.remove("on");
    release(id);
  };
  button.addEventListener("pointerup", up);
  button.addEventListener("pointercancel", up);
  button.addEventListener("lostpointercapture", up);
  return button;
}

export function installTouchPad(host: HTMLElement): void {
  const pad = el("div", "touchpad");

  const left = el("div", "pad-left");
  left.appendChild(buildDpad());

  const right = el("div", "pad-right");
  const small = el("div", "pad-small");
  small.appendChild(buildButton("quest", "QUEST", "pad-pill"));
  small.appendChild(buildButton("menu", "MENU", "pad-pill"));
  const big = el("div", "pad-big");
  big.appendChild(buildButton("b", "B", "pad-round pad-b"));
  big.appendChild(buildButton("a", "A", "pad-round pad-a"));
  right.appendChild(small);
  right.appendChild(big);

  pad.appendChild(left);
  pad.appendChild(right);
  host.appendChild(pad);

  // A held key must not stick when the page loses focus or the app goes to the background.
  window.addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) releaseAll();
  });
  // No long-press menu, text selection or pinch zoom over the controls.
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("gesturestart", (e) => e.preventDefault());
}
