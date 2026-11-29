import Phaser from "phaser";
import { loadAudioOnce } from "./audioAssets";

/**
 * Background music by area. Exploration tracks sit low so they don't wear
 * the player down. Intense music is kept for bosses: BattleScene plays an
 * enemy's `music` track (enemies.json) and pauses the area track meanwhile.
 */
export type MusicArea =
  | "intro"
  | "house"
  | "backyard"
  | "garage"
  | "basement"
  | "utility"
  | "bathroom"
  | "tunnels"
  | "store";

interface MusicTrack {
  key: string;
  volume: number;
}

const MUSIC_BY_AREA: Record<MusicArea, MusicTrack> = {
  intro:    { key: "home-bg",      volume: 0.25 },
  house:    { key: "home-bg",      volume: 0.2 },
  backyard: { key: "overworld-bg", volume: 0.2 },
  garage:   { key: "comfort-bg",   volume: 0.2 },
  basement: { key: "comfort-bg",   volume: 0.18 },
  utility:  { key: "comfort-bg",   volume: 0.18 },
  bathroom: { key: "home-bg",      volume: 0.2 },
  tunnels:  { key: "comfort-bg",   volume: 0.18 },
  store:    { key: "overworld-bg", volume: 0.18 },
};

/** Call from the scene's preload(). */
export function preloadAreaMusic(scene: Phaser.Scene, area: MusicArea): void {
  const { key } = MUSIC_BY_AREA[area];
  loadAudioOnce(scene, key, `/assets-active/audio/${key}.mp3`);
}

/** Starts the area's loop; it stops when the scene shuts down. */
export function playAreaMusic(scene: Phaser.Scene, area: MusicArea): Phaser.Sound.BaseSound {
  const { key, volume } = MUSIC_BY_AREA[area];
  const music = scene.sound.add(key, { loop: true, volume });
  music.play();
  scene.events.once("shutdown", () => music.stop());
  return music;
}
