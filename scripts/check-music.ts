/**
 * npm run music: compiles every track in src/data/music.json and checks that
 * each area and enemy names a track that exists.
 */
import musicData from "../src/data/music.json";
import enemies from "../src/data/enemies.json";
import { areas } from "../src/game/areaData";
import { compileTrack, resolveTrack, type TrackDefinition } from "../src/game/music/notation";

const tracks = musicData.tracks as Record<string, TrackDefinition>;
const errors: string[] = [];

for (const id of Object.keys(tracks)) {
  try {
    const def = resolveTrack(id, tracks);
    if (def.file) {
      console.log(`  ${id.padEnd(12)} file ${def.file}`);
      continue;
    }
    const track = compileTrack(id, tracks);
    const seconds = (track.totalSteps * 60) / track.bpm / track.stepsPerBeat;
    const notes = Object.values(track.channels).reduce((sum, list) => sum + list.length, 0);
    console.log(`  ${id.padEnd(12)} ${seconds.toFixed(1).padStart(5)}s ${track.loop ? "loop" : "once"}  ${notes} notes  vol ${track.volume}`);
  } catch (error) {
    errors.push((error as Error).message);
  }
}

for (const area of areas) {
  const id = (area as { music?: string }).music;
  if (!id) errors.push(`Area "${area.id}" has no "music" (it will be silent)`);
  else if (!tracks[id]) errors.push(`Area "${area.id}" music "${id}" is not in music.json`);
  const battle = (area as { battleMusic?: string }).battleMusic;
  if (battle && !tracks[battle]) errors.push(`Area "${area.id}" battleMusic "${battle}" is not in music.json`);
}
for (const enemy of enemies as { id: string; boss?: boolean; music?: string }[]) {
  if (enemy.music && !tracks[enemy.music]) errors.push(`Enemy "${enemy.id}" music "${enemy.music}" is not in music.json`);
  if (enemy.boss && !enemy.music) errors.push(`Boss "${enemy.id}" has no "music"`);
}

if (errors.length) {
  console.error(`\n${errors.length} music problem(s):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log("\nMusic OK.");
