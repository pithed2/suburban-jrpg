// Bundled by tools/music/render.mjs and run in headless Chromium.
import musicData from "../../src/data/music.json";
import { ChipPlayer } from "../../src/game/music/ChipSynth";
import { compileTrack, resolveTrack, type TrackDefinition } from "../../src/game/music/notation";

const tracks = musicData.tracks as Record<string, TrackDefinition>;

function wav(buffer: AudioBuffer): string {
  const ch = buffer.numberOfChannels, len = buffer.length, sr = buffer.sampleRate;
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); out.setUint32(4, 36 + len * ch * 2, true); str(8, "WAVEfmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true); str(36, "data"); out.setUint32(40, len * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => buffer.getChannelData(c));
  let peak = 0;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) {
    const v = data[c][i]; peak = Math.max(peak, Math.abs(v));
    out.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true);
  }
  (window as unknown as { __peak: Record<string, number> }).__peak ??= {};
  let bin = ""; const bytes = new Uint8Array(out.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return JSON.stringify({ peak, data: btoa(bin) });
}

(window as unknown as Record<string, unknown>).renderTrack = async (id: string, minSeconds: number) => {
  const def = resolveTrack(id, tracks);
  if (def.file) return null;
  const track = compileTrack(id, tracks);
  const once = (track.totalSteps * 60) / track.bpm / track.stepsPerBeat;
  const seconds = track.loop ? Math.max(minSeconds, once * 2) : once + 1.5;
  const ctx = new OfflineAudioContext(1, Math.ceil(44100 * seconds), 44100);
  const player = new ChipPlayer(ctx, track, ctx.destination, 0);
  player.scheduleUntil(seconds);
  return wav(await ctx.startRendering());
};
(window as unknown as Record<string, unknown>).trackIds = Object.keys(tracks);
