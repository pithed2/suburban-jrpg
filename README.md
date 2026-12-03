# The In-Laws Are Coming — A Suburban RPG

A retro NES-style JRPG where ordinary homeowner problems are treated with mythic seriousness.
Dragon Warrior bones. Modern Family comedy. One Dad. Fourteen days. One impossible standard of cleanliness set by someone who does not live here.

---

## What's in the game right now

**Story**
- Opening cutscene — Dad gets woken from his "not-nap," learns the dryer is broken, and discovers the in-laws arrive in two weeks
- Custom name entry for The Dad
- Post-victory wife dialogue teasing the next quest (the toilet)

**World**
- House hub (neighborhood scene) with living room, kitchen, hallway, and mudroom
- Garage dungeon — winding corridors, storage junk, a toolbox chest with the wrench
- Basement dungeon — branching maze, circuit breaker puzzle, dryer boss room

**Combat**
- Turn-based battle system (Fight / Dad Skills / Item / Run)
- Three enemies: Dust Bunny, Angry Dust Bunny (tougher basement variant), Freaky Icky Spider
- Evil Heating Coil boss fight with dedicated boss music
- Dad trash-talk, movie quotes, and dryer boss banter during battle
- Post-boss: the angry dryer swaps to a happy fixed dryer in the world

**Mechanics**
- Circuit breaker puzzle — turn off power before fighting the coil for better odds
- Wrench weapon required for the boss
- XP / leveling / Dad Points / inventory system
- Lasting status effects (`src/game/status.ts`): spider and ant bites leave Dad ITCHY (drains HP while walking until cured with Calamine Lotion from Dome Hepot or a wife check-in); slimes and sprinklers leave him OFF BALANCE (Fight whiffs more in the next battle, then it wears off)
- Quest log and character sheet (press **M**)
- Random encounter toggle dev shortcut (Shift+E)

**Audio**
- Original NES-style chiptune, synthesized in the browser (no audio downloads). Tracks are note data in `src/data/music.json`.
- Each area has its own quiet theme. Regular fights have a low-key battle theme. Each boss has a loud variant of the boss theme.
- Short jingles for victory and defeat. Press **N** to mute or unmute music.

**Controls**

| Key | Action |
|---|---|
| Arrow keys | Move |
| Space | Interact / Advance dialogue |
| N | Mute / unmute music |
| M | Open menu (quests, items, character, save) |
| Q (hold) | Show active quest |
| Shift+D | Dev: reset to first quest |
| Shift+C | Dev: clear save, restart from name entry |
| Shift+E | Dev: toggle random encounters |
| Shift+1 to 9 | Dev: jump to the start of quest N with earlier quests done (also `?quest=N` in the URL) |
| Up Up Down Down Left Right Left Right B A | Dev menu. Phone: the same swipes, then two taps. Works on the title, the opening and name entry, or in the field with the M menu open |

---

## Development

```powershell
npm install
npm run dev        # dev server at http://127.0.0.1:5174
npm run build      # production build → dist/
npm run preview    # preview production build
npm run check      # validate data files and play quests 1-2 headless
npm run balance    # simulate fights: win rates and grind time per area
```

Quests, areas, enemies and tuning live in `src/data/`. See [docs/engine.md](docs/engine.md) for how to add content.

After editing a Tiled map:

```powershell
node scripts/process-maps.mjs   # inline tilesets into processed map
```

---

## Save data

Progress is saved to browser `localStorage`. To reset:

```js
localStorage.removeItem("the-in-laws-are-coming-save");
localStorage.removeItem("suburban-jrpg-save");
location.reload();
```

Or press **Shift+C** in-game.

---

## Deployment

Vercel is connected to `pithed2/suburban-jrpg` watching the `main` branch. Every push to `main` triggers a new deployment.

Vercel settings:
- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`
- Production Branch: `main`

See [vercel.json](vercel.json) for build/output config and the single-page app rewrite rule.
