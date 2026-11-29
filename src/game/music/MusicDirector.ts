/**
 * MusicDirector: one place that decides what music plays.
 * ─────────────────────────────────────────────────────────────────────────────
 * - Field scenes call playField(scene, areaMusic). Walking between two areas
 *   that use the same track keeps it playing without a restart.
 * - BattleScene calls playBattle() / endBattle(). The field track restarts
 *   after the fight, like on the NES.
 * - Jingles (victory, defeat) play once on top of nothing.
 * - Press N to mute or unmute (M is the menu). The choice is saved in localStorage.
 *
 * Tracks come from src/data/music.json. A track with "file" plays an audio
 * file through Phaser; every other track is synthesized by ChipSynth.
 * A track id that is not in music.json is treated as a legacy file at
 * /assets-active/audio/<id>.mp3.
 */
import Phaser from "phaser";
import musicData from "../../data/music.json";
import { ChipPlayer } from "./ChipSynth";
import { compileTrack, resolveTrack, type CompiledTrack, type TrackDefinition } from "./notation";

const TRACKS = musicData.tracks as Record<string, TrackDefinition>;
const MUTE_KEY = "suburban.musicMuted";
const LOOKAHEAD = 0.25;
const TICK_MS = 50;

type Playing =
  | { id: string; kind: "chip"; player: ChipPlayer }
  | { id: string; kind: "file"; sound: Phaser.Sound.BaseSound };

class Director {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private game?: Phaser.Game;
  private current?: Playing;
  private fieldTrack?: string;
  private inBattle = false;
  private timer?: ReturnType<typeof setInterval>;
  private readonly compiled = new Map<string, CompiledTrack>();
  private muted = readMuted();

  /** Hooks the director to the game's audio. Safe to call from every scene. */
  attach(scene: Phaser.Scene): void {
    if (this.game) return;
    this.game = scene.game;
    const manager = scene.sound;
    if (manager instanceof Phaser.Sound.WebAudioSoundManager) {
      this.ctx = manager.context;
      this.bus = this.ctx.createGain();
      this.bus.gain.value = this.muted ? 0 : 1;
      this.bus.connect(manager.masterVolumeNode);
    }
    window.addEventListener("keydown", (event) => {
      if (event.code !== "KeyN" || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      // Letters are typed into the name on the name entry screen.
      if (this.game?.scene.isActive("NameEntryScene")) return;
      {
        this.setMuted(!this.muted);
      }
    });
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  /** Track id playing now, if any. */
  get nowPlaying(): string | undefined {
    return this.current?.id;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      // Storage blocked: the setting lasts for this session only.
    }
    if (this.ctx && this.bus) {
      const now = this.ctx.currentTime;
      this.bus.gain.cancelScheduledValues(now);
      this.bus.gain.setTargetAtTime(muted ? 0 : 1, now, 0.05);
    }
    if (this.current?.kind === "file") (this.current.sound as Phaser.Sound.WebAudioSound).setMute?.(muted);
  }

  /** Area music. No-op when that track already plays. */
  playField(scene: Phaser.Scene, id: string | undefined): void {
    this.attach(scene);
    this.fieldTrack = id;
    if (this.inBattle) return;
    this.switchTo(scene, id, 0.6);
  }

  playBattle(scene: Phaser.Scene, id: string): void {
    this.attach(scene);
    this.inBattle = true;
    this.switchTo(scene, id, 0.15, true);
  }

  /** Back to the area track, from the top. */
  endBattle(scene: Phaser.Scene): void {
    this.inBattle = false;
    this.switchTo(scene, this.fieldTrack, 0.4, true);
  }

  /** One-shot jingle. Stops whatever plays now. */
  playJingle(scene: Phaser.Scene, id: string): void {
    this.attach(scene);
    this.switchTo(scene, id, 0.1, true);
  }

  stop(fade = 0.4): void {
    this.release(fade);
  }

  private release(fade: number): void {
    const playing = this.current;
    this.current = undefined;
    if (!playing) return;
    if (playing.kind === "chip") {
      playing.player.stop(fade);
    } else {
      const sound = playing.sound;
      sound.stop();
      sound.destroy();
    }
  }

  private switchTo(scene: Phaser.Scene, id: string | undefined, fade: number, restart = false): void {
    if (!restart && this.current && this.current.id === id) return;
    this.release(fade);
    if (!id) return;

    const def = TRACKS[id] ? resolveTrack(id, TRACKS) : { file: `/assets-active/audio/${id}.mp3`, volume: 0.45 };
    if (def.file) {
      this.playFile(scene, id, def);
      return;
    }
    if (!this.ctx || !this.bus) return;
    const track = this.compile(id);
    const player = new ChipPlayer(this.ctx, track, this.bus, this.ctx.currentTime + 0.05, fade > 0.3 ? 0.4 : 0);
    this.current = { id, kind: "chip", player };
    player.scheduleUntil(this.ctx.currentTime + LOOKAHEAD);
  }

  private playFile(scene: Phaser.Scene, id: string, def: TrackDefinition): void {
    const key = `music:${id}`;
    const start = () => {
      if (this.current) return;
      const sound = scene.sound.add(key, { loop: def.loop ?? true, volume: def.volume ?? 0.45 });
      if (this.muted) (sound as Phaser.Sound.WebAudioSound).setMute?.(true);
      sound.play();
      this.current = { id, kind: "file", sound };
    };
    if (scene.cache.audio.exists(key)) {
      start();
      return;
    }
    scene.load.audio(key, def.file!);
    scene.load.once(`filecomplete-audio-${key}`, () => {
      if (this.wants(id)) start();
    });
    scene.load.start();
  }

  private wants(id: string): boolean {
    return this.inBattle ? true : this.fieldTrack === id;
  }

  private compile(id: string): CompiledTrack {
    let track = this.compiled.get(id);
    if (!track) {
      track = compileTrack(id, TRACKS);
      this.compiled.set(id, track);
    }
    return track;
  }

  private tick(): void {
    if (!this.ctx || this.current?.kind !== "chip") return;
    const player = this.current.player;
    player.scheduleUntil(this.ctx.currentTime + LOOKAHEAD);
    if (player.endTime !== undefined && this.ctx.currentTime > player.endTime + 0.5) {
      this.current = undefined;
    }
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export const music = new Director();

if (import.meta.env.DEV) (window as unknown as { __music: Director }).__music = music;

/** Track ids, for the data checker. */
export function trackIds(): string[] {
  return Object.keys(TRACKS);
}
