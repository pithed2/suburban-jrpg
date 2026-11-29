/**
 * Chiptune track notation
 * ─────────────────────────────────────────────────────────────────────────────
 * Tracks live in src/data/music.json. A track is a set of patterns played in
 * an order. Each pattern has up to four channels, like the NES:
 *
 *   p1     pulse 1 (lead)
 *   p2     pulse 2 (harmony / arpeggio)
 *   tri    triangle (bass, no volume control on real hardware)
 *   noise  drums: k = kick, s = snare, h = hat, S = crash
 *
 * Channel text is a list of tokens separated by spaces:
 *   C4      note for 1 step          C#4 / Db4  sharps and flats
 *   C4:3    note for 3 steps         r / r:4    rest
 *   ~ / ~:2 tie, extends the note before it
 *   |       bar line, ignored (use it to keep bars readable)
 *   ( ... )*N  repeat the group N times (groups can nest)
 *
 * One step = 1 / stepsPerBeat of a beat. With stepsPerBeat 2, a step is an
 * eighth note and a 4/4 bar is 8 steps.
 *
 * Every channel in one pattern must add up to the same number of steps.
 * `npm run music` checks this.
 */

export type ChannelId = "p1" | "p2" | "tri" | "noise";
export const CHANNELS: ChannelId[] = ["p1", "p2", "tri", "noise"];

export type DrumId = "k" | "s" | "h" | "S";

export interface VoiceDefinition {
  /** Pulse duty cycle: 0.125, 0.25 or 0.5. Ignored on tri and noise. */
  duty?: number;
  /** 0..1 channel level. */
  vol?: number;
  /** Seconds for the note to fall from vol to sustain * vol. 0 = no decay. */
  decay?: number;
  /** 0..1, level kept after the decay. */
  sustain?: number;
  /** Fraction of the step length the note sounds (staccato < 1). */
  gate?: number;
  /** Vibrato depth in cents, starting after vibratoDelay seconds. */
  vibrato?: number;
  vibratoDelay?: number;
}

export interface PatternDefinition {
  p1?: string;
  p2?: string;
  tri?: string;
  noise?: string;
}

export interface TrackDefinition {
  /** Short description for the jukebox and docs. */
  title?: string;
  /** Plays an audio file instead of synth data, e.g. "/assets-active/audio/x.mp3". */
  file?: string;
  /** Copy everything from another track, then apply the fields set here. */
  base?: string;
  bpm?: number;
  stepsPerBeat?: number;
  /** Overall track level, 0..1. Area tracks stay low; bosses go high. */
  volume?: number;
  /** false = play once (jingles). */
  loop?: boolean;
  /** Index into order where the loop restarts (lets a track have an intro). */
  loopTo?: number;
  /** Semitones added to every pitched note. */
  transpose?: number;
  /** Re-voices a major-key track in natural minor. Needs key. */
  mode?: "minor";
  /** Tonic of the written key, e.g. "D". Used by mode. */
  key?: string;
  /** Channels to leave silent. */
  mute?: ChannelId[];
  voices?: Partial<Record<ChannelId, VoiceDefinition>>;
  patterns?: Record<string, PatternDefinition>;
  order?: string[];
}

export interface NoteEvent {
  /** Start, in steps from the top of the track. */
  step: number;
  /** Length, in steps. */
  length: number;
  /** MIDI note number, or a drum id on the noise channel. */
  midi?: number;
  drum?: DrumId;
}

export interface CompiledTrack {
  id: string;
  title: string;
  bpm: number;
  stepsPerBeat: number;
  volume: number;
  loop: boolean;
  /** Step where the loop restarts. */
  loopStep: number;
  /** Total length, in steps. */
  totalSteps: number;
  voices: Record<ChannelId, Required<VoiceDefinition>>;
  channels: Record<ChannelId, NoteEvent[]>;
}

const NOTE_BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DRUMS: DrumId[] = ["k", "s", "h", "S"];

const DEFAULT_VOICES: Record<ChannelId, Required<VoiceDefinition>> = {
  p1: { duty: 0.5, vol: 0.5, decay: 0.25, sustain: 0.6, gate: 0.9, vibrato: 0, vibratoDelay: 0.25 },
  p2: { duty: 0.25, vol: 0.35, decay: 0.15, sustain: 0.5, gate: 0.85, vibrato: 0, vibratoDelay: 0.25 },
  tri: { duty: 0.5, vol: 0.7, decay: 0, sustain: 1, gate: 0.95, vibrato: 0, vibratoDelay: 0.25 },
  noise: { duty: 0.5, vol: 0.35, decay: 0, sustain: 1, gate: 1, vibrato: 0, vibratoDelay: 0.25 },
};

export function noteToMidi(name: string): number | undefined {
  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(name);
  if (!match) return undefined;
  const base = NOTE_BASE[match[1].toUpperCase()];
  const accidental = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  return (Number(match[3]) + 1) * 12 + base + accidental;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Expands ( ... )*N groups, innermost first. */
export function expandRepeats(text: string): string {
  let out = text;
  const inner = /\(([^()]*)\)\*(\d+)/;
  for (let guard = 0; guard < 1000 && inner.test(out); guard++) {
    out = out.replace(inner, (_all, body: string, count: string) => {
      return Array.from({ length: Number(count) }, () => body).join(" ");
    });
  }
  if (/[()]/.test(out)) throw new Error(`Unbalanced repeat group in "${text}"`);
  return out;
}

/** Parses one channel's text into events. Throws on bad tokens. */
export function parseChannel(text: string, channel: ChannelId, startStep = 0): { events: NoteEvent[]; steps: number } {
  const events: NoteEvent[] = [];
  let step = startStep;
  const tokens = expandRepeats(text).split(/\s+/).filter((t) => t && t !== "|");

  for (const token of tokens) {
    const [head, lenText] = token.split(":");
    const length = lenText === undefined ? 1 : Number(lenText);
    if (!Number.isFinite(length) || length <= 0) throw new Error(`Bad length in token "${token}"`);

    if (head === "r") {
      step += length;
      continue;
    }
    if (head === "~") {
      const last = events[events.length - 1];
      if (!last || last.step + last.length !== step) throw new Error(`Tie "~" has no note right before it`);
      last.length += length;
      step += length;
      continue;
    }
    if (channel === "noise") {
      if (!DRUMS.includes(head as DrumId)) throw new Error(`Unknown drum "${head}" (use k, s, h, S)`);
      events.push({ step, length, drum: head as DrumId });
    } else {
      const midi = noteToMidi(head);
      if (midi === undefined) throw new Error(`Unknown note "${head}"`);
      events.push({ step, length, midi });
    }
    step += length;
  }
  return { events, steps: step - startStep };
}

/** Resolves base tracks so every field is filled in. */
export function resolveTrack(id: string, all: Record<string, TrackDefinition>, seen: string[] = []): TrackDefinition {
  const def = all[id];
  if (!def) throw new Error(`Unknown track "${id}"`);
  if (!def.base) return def;
  if (seen.includes(id)) throw new Error(`Track base loop: ${[...seen, id].join(" -> ")}`);
  const parent = resolveTrack(def.base, all, [...seen, id]);
  const voices: Partial<Record<ChannelId, VoiceDefinition>> = { ...parent.voices };
  for (const channel of CHANNELS) {
    if (def.voices?.[channel]) voices[channel] = { ...parent.voices?.[channel], ...def.voices[channel] };
  }
  return {
    ...parent,
    ...def,
    transpose: (parent.transpose ?? 0) + (def.transpose ?? 0),
    voices,
    base: undefined,
  };
}

function minorShift(midi: number, tonic: number): number {
  const degree = (((midi - tonic) % 12) + 12) % 12;
  // Major 3rd, 6th and 7th drop a semitone in natural minor.
  return degree === 4 || degree === 9 || degree === 11 ? midi - 1 : midi;
}

export function compileTrack(id: string, all: Record<string, TrackDefinition>): CompiledTrack {
  const def = resolveTrack(id, all);
  if (def.file) throw new Error(`Track "${id}" is a file track; nothing to compile`);
  const patterns = def.patterns ?? {};
  const order = def.order ?? Object.keys(patterns);
  const transpose = def.transpose ?? 0;
  const tonic = def.key ? NOTE_BASE[def.key[0].toUpperCase()] + (def.key[1] === "#" ? 1 : def.key[1] === "b" ? -1 : 0) : 0;
  if (def.mode === "minor" && !def.key) throw new Error(`Track "${id}" sets mode without key`);

  const channels: Record<ChannelId, NoteEvent[]> = { p1: [], p2: [], tri: [], noise: [] };
  let step = 0;
  let loopStep = 0;
  order.forEach((patternId, index) => {
    if (index === (def.loopTo ?? 0)) loopStep = step;
    const pattern = patterns[patternId];
    if (!pattern) throw new Error(`Track "${id}" order names unknown pattern "${patternId}"`);
    let length: number | undefined;
    for (const channel of CHANNELS) {
      const text = pattern[channel];
      if (!text) continue;
      let parsed: ReturnType<typeof parseChannel>;
      try {
        parsed = parseChannel(text, channel, step);
      } catch (error) {
        throw new Error(`Track "${id}" pattern "${patternId}" ${channel}: ${(error as Error).message}`);
      }
      if (length !== undefined && parsed.steps !== length) {
        throw new Error(`Track "${id}" pattern "${patternId}": ${channel} is ${parsed.steps} steps, other channels are ${length}`);
      }
      length = parsed.steps;
      if (def.mute?.includes(channel)) continue;
      for (const event of parsed.events) {
        if (event.midi !== undefined) {
          let midi = event.midi;
          if (def.mode === "minor") midi = minorShift(midi, tonic);
          event.midi = midi + transpose;
        }
        channels[channel].push(event);
      }
    }
    step += length ?? 0;
  });

  const voices = {} as Record<ChannelId, Required<VoiceDefinition>>;
  for (const channel of CHANNELS) voices[channel] = { ...DEFAULT_VOICES[channel], ...def.voices?.[channel] };

  return {
    id,
    title: def.title ?? id,
    bpm: def.bpm ?? 120,
    stepsPerBeat: def.stepsPerBeat ?? 2,
    volume: def.volume ?? 0.4,
    loop: def.loop ?? true,
    loopStep,
    totalSteps: step,
    voices,
    channels,
  };
}
