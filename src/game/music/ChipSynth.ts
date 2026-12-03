/**
 * ChipSynth: plays a compiled track with Web Audio, NES style.
 * ─────────────────────────────────────────────────────────────────────────────
 * Two pulse channels (duty 12.5 / 25 / 50 %), one triangle and one noise
 * channel. Notes are scheduled a short time ahead of the audio clock, so
 * timing stays tight even when frames drop.
 *
 * Works on a live AudioContext (the game) and on an OfflineAudioContext
 * (tools/render-music, which renders tracks to WAV for review).
 */
import { CHANNELS, midiToFrequency, type ChannelId, type CompiledTrack, type DrumId, type NoteEvent } from "./notation";

const pulseWaves = new WeakMap<BaseAudioContext, Map<number, PeriodicWave>>();
const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  let byDuty = pulseWaves.get(ctx);
  if (!byDuty) {
    byDuty = new Map();
    pulseWaves.set(ctx, byDuty);
  }
  const cached = byDuty.get(duty);
  if (cached) return cached;
  const harmonics = 48;
  const real = new Float32Array(harmonics);
  const imag = new Float32Array(harmonics);
  for (let n = 1; n < harmonics; n++) {
    real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  }
  const wave = ctx.createPeriodicWave(real, imag);
  byDuty.set(duty, wave);
  return wave;
}

/** 1-bit LFSR noise, like the NES noise channel in long mode. */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseBuffers.get(ctx);
  if (cached) return cached;
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lfsr = 1;
  // Clock the register at about 32 kHz, hold the output between clocks.
  const hold = Math.max(1, Math.round(ctx.sampleRate / 32000));
  let value = 1;
  for (let i = 0; i < length; i++) {
    if (i % hold === 0) {
      const bit = (lfsr ^ (lfsr >> 1)) & 1;
      lfsr = (lfsr >> 1) | (bit << 14);
      value = lfsr & 1 ? 1 : -1;
    }
    data[i] = value;
  }
  noiseBuffers.set(ctx, buffer);
  return buffer;
}

interface Cursor {
  pass: number;
  index: number;
}

export class ChipPlayer {
  readonly track: CompiledTrack;
  private readonly ctx: BaseAudioContext;
  private readonly out: GainNode;
  private readonly secondsPerStep: number;
  private readonly loopIndex: Record<ChannelId, number>;
  private readonly cursors: Record<ChannelId, Cursor>;
  private readonly startTime: number;
  private stopped = false;
  /** Set once a non-looping track has scheduled its last note. */
  endTime?: number;

  constructor(ctx: BaseAudioContext, track: CompiledTrack, destination: AudioNode, startTime = ctx.currentTime + 0.05, fadeIn = 0) {
    this.ctx = ctx;
    this.track = track;
    this.startTime = startTime;
    this.secondsPerStep = 60 / track.bpm / track.stepsPerBeat;
    this.out = ctx.createGain();
    if (fadeIn > 0) {
      this.out.gain.setValueAtTime(0, startTime);
      this.out.gain.linearRampToValueAtTime(track.volume, startTime + fadeIn);
    } else {
      this.out.gain.value = track.volume;
    }
    this.out.connect(destination);
    this.loopIndex = {} as Record<ChannelId, number>;
    this.cursors = {} as Record<ChannelId, Cursor>;
    for (const channel of CHANNELS) {
      const events = track.channels[channel];
      const first = events.findIndex((e) => e.step >= track.loopStep);
      this.loopIndex[channel] = first < 0 ? events.length : first;
      this.cursors[channel] = { pass: 0, index: 0 };
    }
    if (!track.loop) this.endTime = startTime + track.totalSteps * this.secondsPerStep;
  }

  /** Absolute step of an event in a given pass through the track. */
  private absoluteStep(event: NoteEvent, pass: number): number {
    if (pass === 0) return event.step;
    const loopLength = this.track.totalSteps - this.track.loopStep;
    return this.track.totalSteps + (pass - 1) * loopLength + (event.step - this.track.loopStep);
  }

  /** Schedules every note that starts before `until` (audio clock seconds). */
  scheduleUntil(until: number): void {
    if (this.stopped) return;
    const loopLength = this.track.totalSteps - this.track.loopStep;
    for (const channel of CHANNELS) {
      const events = this.track.channels[channel];
      if (events.length === 0) continue;
      const cursor = this.cursors[channel];
      for (let guard = 0; guard < 10000; guard++) {
        if (cursor.index >= events.length) {
          if (!this.track.loop || loopLength <= 0 || this.loopIndex[channel] >= events.length) break;
          cursor.pass += 1;
          cursor.index = this.loopIndex[channel];
        }
        const event = events[cursor.index];
        const time = this.startTime + this.absoluteStep(event, cursor.pass) * this.secondsPerStep;
        if (time >= until) break;
        // Skip notes that are already in the past (tab was asleep).
        if (time >= this.ctx.currentTime - 0.01) this.playNote(channel, event, time);
        cursor.index += 1;
      }
    }
  }

  /** Fades out and releases the audio graph. */
  stop(fadeSeconds = 0.3): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    const gain = this.out.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + fadeSeconds);
    setTimeout(() => this.out.disconnect(), (fadeSeconds + 0.5) * 1000);
  }

  private playNote(channel: ChannelId, event: NoteEvent, time: number): void {
    const voice = this.track.voices[channel];
    const duration = event.length * this.secondsPerStep * voice.gate;
    if (channel === "noise") {
      if (event.drum) this.playDrum(event.drum, time, voice.vol);
      return;
    }
    if (event.midi === undefined) return;

    const ctx = this.ctx;
    const freq = midiToFrequency(event.midi);
    const osc = ctx.createOscillator();
    if (channel === "tri") osc.type = "triangle";
    else osc.setPeriodicWave(pulseWave(ctx, voice.duty));
    osc.frequency.setValueAtTime(freq, time);

    const amp = ctx.createGain();
    const peak = voice.vol;
    const attack = 0.004;
    const end = time + Math.max(duration, attack + 0.01);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(peak, time + attack);
    if (voice.decay > 0) amp.gain.setTargetAtTime(peak * voice.sustain, time + attack, voice.decay / 3);
    amp.gain.setTargetAtTime(0, end, 0.012);

    if (voice.vibrato > 0 && duration > voice.vibratoDelay + 0.1) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.5;
      const depth = ctx.createGain();
      const hz = freq * (Math.pow(2, voice.vibrato / 1200) - 1);
      depth.gain.setValueAtTime(0, time);
      depth.gain.setValueAtTime(0, time + voice.vibratoDelay);
      depth.gain.linearRampToValueAtTime(hz, time + voice.vibratoDelay + 0.15);
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(time);
      lfo.stop(end + 0.08);
    }

    osc.connect(amp).connect(this.out);
    osc.start(time);
    osc.stop(end + 0.08);
  }

  private playDrum(drum: DrumId, time: number, vol: number): void {
    const ctx = this.ctx;
    const amp = ctx.createGain();
    amp.connect(this.out);

    if (drum === "k") {
      // Triangle pitch drop, the usual NES kick trick.
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(170, time);
      osc.frequency.exponentialRampToValueAtTime(45, time + 0.09);
      amp.gain.setValueAtTime(vol * 1.6, time);
      amp.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      osc.connect(amp);
      osc.start(time);
      osc.stop(time + 0.14);
      return;
    }

    const shape: Record<Exclude<DrumId, "k">, { type: BiquadFilterType; freq: number; length: number; level: number }> = {
      s: { type: "bandpass", freq: 1800, length: 0.12, level: 1 },
      h: { type: "highpass", freq: 7000, length: 0.035, level: 0.5 },
      S: { type: "highpass", freq: 3000, length: 0.5, level: 0.6 },
    };
    const spec = shape[drum];
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = spec.type;
    filter.frequency.value = spec.freq;
    amp.gain.setValueAtTime(vol * spec.level, time);
    amp.gain.exponentialRampToValueAtTime(0.001, time + spec.length);
    source.connect(filter).connect(amp);
    // Random offset so repeated hits do not sound identical.
    source.start(time, Math.random() * 0.5);
    source.stop(time + spec.length + 0.02);
  }
}
