/**
 * screen.ts: picks the game's canvas size from the display, once, at startup.
 * ─────────────────────────────────────────────────────────────────────────────
 * The game is portrait on every device. The logical canvas is between
 * MIN_W x MIN_H and MAX_W x MAX_H game pixels. At boot we pick the largest whole
 * zoom (in device pixels) where a canvas of at least the minimum size fits next
 * to the touch controls, then grow the canvas to fill what is left, up to the max.
 * Whole device-pixel zoom keeps every game pixel the same size (crisp pixel art).
 *
 * The size is fixed after boot. A rotation or window resize only changes the zoom
 * (see installScaler in main.ts), because every scene lays itself out once.
 *
 * Every layout reads SCREEN.w / SCREEN.h. Nothing may assume 320x180 again.
 *
 * URL overrides for testing: ?screen=160x240 forces a size, ?touch=1 / ?touch=0
 * forces the on-screen controls on or off.
 */

export const MIN_W = 144;
export const MAX_W = 192;
export const MIN_H = 240; // fits a 96 px boss plus its name above the message window
export const MAX_H = 288;

/** CSS px the on-screen controls take: a strip under the game in portrait... */
export const PAD_STRIP_H = 172;
/** ...or a column on each side of the game in landscape. */
export const PAD_SIDE_W = 156;

export interface ScreenInfo {
  /** Logical canvas width in game pixels. Always even. */
  w: number;
  /** Logical canvas height in game pixels. Always even. */
  h: number;
  /** Show the on-screen d-pad and buttons. */
  touch: boolean;
}

function params(): URLSearchParams {
  try {
    return new URLSearchParams(window.location.search);
  } catch {
    return new URLSearchParams();
  }
}

export function detectTouch(): boolean {
  if (typeof window === "undefined") return false;
  const forced = params().get("touch");
  if (forced === "1") return true;
  if (forced === "0") return false;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  return coarse || ((navigator.maxTouchPoints ?? 0) > 0 && !(window.matchMedia?.("(pointer: fine)").matches ?? false));
}

const even = (n: number) => n - (n % 2);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Space left for the canvas, in CSS px, after the controls. */
export function availableCss(cssW: number, cssH: number, touch: boolean): { w: number; h: number } {
  if (!touch) return { w: cssW, h: cssH };
  const landscape = cssW > cssH;
  return landscape
    ? { w: Math.max(0, cssW - 2 * PAD_SIDE_W), h: cssH }
    : { w: cssW, h: Math.max(0, cssH - PAD_STRIP_H) };
}

/** Pure size picker, exported for tests. */
export function pickSize(cssW: number, cssH: number, dpr: number, touch: boolean): { w: number; h: number } {
  const avail = availableCss(cssW, cssH, touch);
  const physW = avail.w * dpr;
  const physH = avail.h * dpr;
  for (let zoom = 16; zoom >= 1; zoom--) {
    const w = even(Math.min(MAX_W, Math.floor(physW / zoom)));
    const h = even(Math.min(MAX_H, Math.floor(physH / zoom)));
    if (w >= MIN_W && h >= MIN_H) return { w, h };
  }
  // Tiny window: use the minimum and let the scaler shrink it.
  return { w: MIN_W, h: MIN_H };
}

/**
 * Device-pixel zoom for a fixed canvas in the space available now. Returns the
 * CSS zoom factor to give Phaser (device zoom / dpr). Falls back to a fractional
 * fit only when not even 1 device pixel per game pixel fits.
 */
export function cssZoomFor(w: number, h: number, cssW: number, cssH: number, dpr: number, touch: boolean): number {
  const avail = availableCss(cssW, cssH, touch);
  const physW = avail.w * dpr;
  const physH = avail.h * dpr;
  const zoom = Math.floor(Math.min(physW / w, physH / h));
  if (zoom >= 1) return zoom / dpr;
  return Math.max(0.1, Math.min(avail.w / w, avail.h / h));
}

function computeScreen(): ScreenInfo {
  if (typeof window === "undefined") return { w: MIN_W, h: MIN_H, touch: false };
  const touch = detectTouch();
  const forced = params().get("screen")?.match(/^(\d+)x(\d+)$/);
  if (forced) {
    return {
      w: even(clamp(Number(forced[1]), MIN_W, MAX_W)),
      h: even(clamp(Number(forced[2]), MIN_H, MAX_H)),
      touch,
    };
  }
  const size = pickSize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, touch);
  return { ...size, touch };
}

export const SCREEN: ScreenInfo = computeScreen();

/** Button names for on-screen hints, so text matches the device. */
export const KEY = SCREEN.touch
  ? { confirm: "A", cancel: "B", menu: "MENU", quest: "QUEST", move: "D-PAD" }
  : { confirm: "SPACE", cancel: "ESC", menu: "M", quest: "Q", move: "ARROWS" };

/**
 * Camera bounds for a field map. A map smaller than the screen on one axis is
 * centered on that axis instead of pinned to the top-left corner.
 */
export function setFieldBounds(camera: { setBounds(x: number, y: number, w: number, h: number): unknown }, worldW: number, worldH: number): void {
  const padX = Math.max(0, SCREEN.w - worldW);
  const padY = Math.max(0, SCREEN.h - worldH);
  camera.setBounds(-Math.floor(padX / 2), -Math.floor(padY / 2), worldW + padX, worldH + padY);
}
