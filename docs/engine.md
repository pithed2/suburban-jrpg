# Quest engine

This document tells you how to add quests, areas, enemies and boss gates.
Content is in JSON. You do not change TypeScript to add a normal quest beat.

## Files

| File | Contents |
| --- | --- |
| `src/data/quests/<id>.json` | Quest title, steps, defeat lines, quest-only events (for example the wife). |
| `src/data/areas/<id>.json` | Hotspots, chests, random encounters, area events, shop stock. |
| `src/data/enemies.json` | Enemy stats, attacks, battle look, music, boss modifiers. |
| `src/data/items.json` | Weapons, armor, consumables, prices. |
| `src/data/skills.json` | Dad Skills and the level that unlocks each one. |
| `src/data/balance.json` | Level curve, defeat penalty, run chance, tuning targets per area. |
| `src/data/music.json` | Chiptune tracks (or audio file paths) for areas, battles, bosses and jingles. |
| `src/data/dialogue.json` | Random line pools (`brain:`, `dad:`, `movie:`, `banter:` voices). |

Register a new quest file in `src/game/quests.ts`. Register a new area file in `src/game/areaData.ts`.

## Code that uses the data

- `src/game/FieldKit.ts`: shared field logic. Every walkable scene uses it.
- `src/scenes/BattleScene.ts`: the one battle screen. It runs on top of the paused field scene.
- `src/game/BattleManager.ts`: turn math. It has no Phaser code.
- `src/game/engine/script.ts`: the event runner.
- `src/game/engine/conditions.ts`: the `when` checks.

A field scene only draws its map, its own sprites and its exits. Then it calls `kit.update()`, `kit.onStep()` and `kit.goto()`.

## Events

An event is a list of rules. The runner does the first rule whose `when` passes. If a rule has `"continue": true`, the runner also checks the rules after it.

```json
"breaker": [
  { "when": { "flags": ["circuitBreakerOff"] }, "do": [ { "say": [["NARRATOR", "Already off."]] } ] },
  { "do": [ { "set": { "circuitBreakerOff": true } }, { "complete": "flip-breaker" }, { "step": "defeat-heating-coil" } ] }
]
```

The runner looks for an event key in this order:

1. The active quest file, key `<areaId>:<event>`.
2. The area file, key `<event>`.

Special event keys: `enter` (Dad enters the area), `default` (Space with no hotspot near), `buy:<itemId>` (shop purchase), `exit` (scene-specific).

## Hotspots

```json
{ "id": "coil", "col": 32, "row": 19, "radius": 3 }
{ "id": "breaker", "col": 14, "row": 10, "adjacent": true }
{ "id": "chest:first-aid", "col": 17, "row": 17, "radius": 1.75, "solid": true,
  "chest": { "id": "basement:first-aid", "frame": 4, "tint": "#aaaaaa" } }
```

- `radius` is in tiles. The default is 2.
- `adjacent` triggers only from the four tiles next to the hotspot.
- `solid` blocks the tile.
- `chest` draws a chest. The chest shows open when its id is in `openedChestIds` or its `flag` is true.
- The first hotspot in the list that matches wins. Put small hotspots before large ones.

### Locked doors

```json
{ "id": "door:bathroom", "col": 11, "row": 2, "adjacent": true, "solid": true, "door": true,
  "when": { "notFlags": ["bathroomUnlocked"], "not": { "questsDone": ["fix-bathroom"] } } }
```

- While `when` passes the door is locked: the tile is solid, and walking into it or Space next to it runs the event with the hotspot id.
- When `when` fails the door is open and Dad walks through. The unlock event sets the flag (and usually `take`s the key item).
- The scene draws the door. It calls `kit.isDoorLocked(id)` in `onRefresh` and `kit.bump(col, row)` from the mover's bump callback.
- Write `when` so that old saves past the quest see the door open (for example `questsDone`).
- The map check treats a door as open. The quest walkthrough must check that it unlocks.

First use: the bathroom privacy lock in quest 2. The key is in the kitchen junk drawer (house hotspot `junk-drawer`), and only after Dad has seen the lock.

### Loot chests

A chest with a `loot` table needs no event. The field opens it and rolls the table one time.

```json
{ "id": "chest:sump", "col": 46, "row": 29, "radius": 1.75, "solid": true,
  "chest": { "id": "basement:sump", "frame": 4,
    "loot": [ { "weight": 3, "cash": [6, 14] }, { "weight": 1, "item": "leftover-pizza" } ] } }
```

- `weight` sets how often an entry wins against the other entries.
- `cash: [min, max]` gives Love Points. `item` gives one item. `items: [...]` gives several at once.
- A second open shows "Empty."
- An event with the same id as the hotspot replaces the loot rule. Use an event for a chest with fixed contents (for example `chest:mallet`).
- The `{ "loot": [...] }` action rolls a table from any script.

## Actions

| Action | Effect |
| --- | --- |
| `{ "say": [lines] }` | Show dialogue. See "Lines". |
| `{ "set": { "flag": true } }` | Set or clear flags. |
| `{ "complete": "step" }` or `["a", "b"]` | Mark quest steps complete. |
| `{ "step": "step" }` | Set the active step. |
| `{ "startQuest": "id" }` | Start a quest at its first step. |
| `{ "completeQuest": "id" }` | Add the quest to the completed list. |
| `{ "give": "item" }`, `{ "take": "item" }`, `{ "equip": "item" }` | Change inventory or equipment. |
| `{ "cash": 5 }`, `{ "xp": 3 }` | Add Love Points or XP. `xp` sets `{levelUp}` for the next line. |
| `{ "open": "chestId" }` | Mark a chest open. |
| `{ "heal": "hp" }` or `"all"` | Restore HP, or HP and DP. |
| `{ "checkIn": true }` | The wife's XP hint and heal. |
| `{ "shed": true }` | Open the Shed: spare gear goes in, Dad can put on stored gear. |
| `{ "hud": "POWER OUT" }` | Change the quest bar prefix. `null` resets it. |
| `{ "battle": "enemyId", "victory": [...], "defeat": [...], "escape": [...] }` | Start a battle. With no `defeat` actions, Dad goes to the area's `returnTo`. |
| `{ "goto": "SceneKey", "spawn": "x" }`, `{ "home": true }` | Leave the scene. The script stops. |
| `{ "if": {condition}, "then": [...], "else": [...] }` | Branch. |
| `{ "run": "eventKey" }` | Run another event of the same area. |
| `{ "save": true }`, `{ "stop": true }` | Save now. End the script. |
| `{ "cameo": "kid", "move": "enter" }` | The scene walks an extra character on (`"exit"` walks it off). The script waits. Only the house has a cameo now: the kid, down the bathroom stairs to the living room doorway. Other scenes skip it. |

Wandering NPCs (wife, Mrs. Okafor, Biscuit) use `src/game/Wanderer.ts`. The hotspot tile in the area JSON is the NPC's start tile. The scene gives FieldKit the live tile through `hotspotAt`, so talking and solid checks follow the NPC.

The field saves the game after each event.

## Lines

```json
["NARRATOR", "Plain line. {name} is the player name."]
{ "speaker": "DAD'S BRAIN", "voice": "brain:battle" }
{ "narrate": "basementIntro" }
```

Voice tokens: `brain:<context>`, `dad:<context>:<mood>`, `movie:<context>`, `banter:<enemyKey>`, `combat:<mood>`.

## Conditions

All listed checks must pass:

`flags`, `notFlags`, `items`, `notItems`, `equipped`, `quest`, `step`, `stepsDone`, `questsDone`, `opened`, `notOpened`, `minLevel`, `maxLevel`, `any` (one of the nested blocks), `not` (the nested block fails).

`items` counts the inventory and the equipped weapon and armor.

## Item gates and boss modifiers

Use two tools to make a side quest matter for a boss:

1. **Hard gate.** The boss event checks a condition before the battle. Example: the toilet needs `ownsPlunger`.
2. **Soft gate.** The enemy has `modifiers`. Each modifier with a passing `when` changes the fight.

```json
"modifiers": [
  {
    "when": { "items": ["gutter-scoop"] },
    "startMessage": "The scoop finds the weak spot.",
    "defenseScale": 0.5,
    "heroDamageScale": 1.5,
    "attackScale": 0.8,
    "attackPattern": [ { "message": "sloshes", "damage": 6, "damageMin": 4, "damageMax": 8 } ],
    "runChance": 0.6,
    "runMessages": { "success": "...", "fail": "..." },
    "banter": "gutterBoss"
  }
]
```

## Gear, equipping and the Shed

Code: `src/game/gear.ts`.

- Dad equips weapons and armor himself: MENU > EQUIP, the shop prompt after a purchase, or the Shed. Content must not use `equip`; use `give` and a line that says `{menu} > EQUIP`.
- Equipped gear is also in `inventory`. These Two Hands are always available and never stored.
- An area with `"home": true` (house, backyard) moves every weapon and armor Dad is not wearing to `player.shed` when he enters.
- The Shed (backyard shed; the back door before quest 3) rests Dad and lets him put on stored gear. What he takes off goes into the Shed.
- `items` and `equipped` conditions count only gear Dad carries, not the Shed. To make a tool matter for a boss, check it with `items` in a modifier: the Equip page then shows "WEAKENS <boss>".
- Shop: LEFT/RIGHT opens the Dome Hepot app: the item's `review` (stars, text, by) and a side-by-side of every same-kind item in the store (stat and price).
- Stat info is read from data: ATK = STR + power, DEF = base defense + armor. "GOOD VS" / "BAD VS" come from `damageByWeapon` (tuned damage at least 1.7x or at most 0.6x the enemy's default). An item's optional `special` text is shown too.

## Drops and tint

```json
"drops": [ { "item": "leftover-pizza", "chance": 0.12 } ],
"battleView": { "tint": "#7cb342" }
```

- Each drop rolls one time after a win. The battle text shows "IT DROPPED X!".
- `tint` colors the enemy art. Do not use it for new enemies: a tint moves the colors off the NES palette. Make a palette-swapped copy instead (add it to `scripts/art/enemy_variants.py`).

## Enemy sprites

- Standard: 48x48 regular, 64x64 large (a big regular enemy, for example the Shingle Golem), 96x96 boss, 32x32 world object. Indexed PNG-8, NES palette (`tools/nes-palette.json`), alpha 0 or 255 only.
- Check a sprite: `python3 tools/validate_sprite.py check <png>`. Make a 48/96 sprite from a large render: `python3 tools/validate_sprite.py snap <src> <out> --kind regular`.
- Do not set `battleView.width`, `height` or `y` for these sprites. The battle window shows them at native size (1 texel = 1 game pixel) and gets taller for a boss. Only the quest 3 art still uses `width`/`height`.

The Evil Heating Coil uses modifiers. With `circuitBreakerOff` its attacks drop from 10-15 to 6-8 and RUN gets easier.

## Boss phases and named attackers

An enemy can change mid-fight. Each entry in `phases` starts one time, the first time a hit from Dad takes the enemy to `atHpFraction` of its max HP or lower. Phases start in list order.

```json
"phases": [
  { "atHpFraction": 0.6, "texture": "downspout-hydra-2heads", "message": "Dad knocks the Left Head clean off!",
    "attackPattern": [ { "actor": "The Middle Head", "message": "clogs", "damage": 37, "damageMin": 35, "damageMax": 39 } ] },
  { "atHpFraction": 0.3, "texture": "downspout-hydra", "heal": 40, "message": "The Left Head grows back." }
]
```

- `texture` (optional) changes the enemy art from now on. Load the key in `BootScene`. The screen flashes and shakes at every phase start.
- `attackPattern` replaces the attacks from now on. Modifier scales (for example the Gutter Scoop) still apply.
- `heal` gives HP back, up to max HP.
- The battle shows the hit first, then the phase line.
- An attack with `actor` names who attacks in place of the enemy name: "The Left Head sloshes." Without it the line is "<enemy name> <message>."

The Downspout Hydra (quest 4) uses both. Andy's art has no head-missing variants, so its phases change attacks and HP only. Every phase start flashes and shakes the battle screen. To add phase art later, put a `texture` on the phase and load it in `BootScene`.

## Pressure counter

An enemy can build up to a big attack. The counter goes up by one each enemy turn. When it reaches `every`, the enemy uses `attack` and the counter starts again. The enemy panel shows the counter (for example `PRESSURE 3/5`). `warn` is an extra battle line on the turn before the big attack.

```json
"pressure": { "every": 5, "gauge": "PRESSURE", "warn": "The relief valve starts to whistle.",
  "attack": { "message": "opens its relief valve. RELIEF VALVE BLAST", "damage": 52, "damageMin": 50, "damageMax": 54 } }
```

- A phase can set `pressureEvery` to make the attack come sooner. The counter keeps its value.
- A modifier with `"noPressure": true` turns the counter off. The Tank (quest 5) uses this for the Owner's Manual. A second modifier (`tankDrained`) softens it; modifiers stack.

## Dad Skills with a condition

A skill in `skills.json` can have `when` (a condition) on top of `levelRequired`. Dad has the skill only when both pass, and the level-up line names it only then. `messages` replaces the enemy's `dadSkill` line with the skill's own lines. Example: Call Dave (LV13, needs `droneReturned`).

## Dark rooms

`MechanicalRoomScene` puts a black square on every tile and shows only the tiles near Dad: radius 1, or 3 with the `headlamp` item. The radius check is `dc*dc + dr*dr <= r*r + r`. Copy `updateLight()` to make another dark room.

## Random encounters

```json
"randomEncounters": {
  "enabled": true,
  "stepDistance": 80,
  "baseChance": 0.22,
  "cooldownRolls": 3,
  "disabledWhen": { "flags": ["clogBossDefeated"] },
  "introMessages": ["Something shifts."],
  "entries": [
    { "enemyId": "mold-patch", "weight": 2, "minPlayerLevel": 3, "when": { "notFlags": ["moldCleaned"] } }
  ]
}
```

`stepDistance` is in pixels. One tile is 16 pixels.

An entry with `regions` rolls only when Dad stands in one of the boxes. A box is `[col0, row0, col1, row1]`, inclusive. Use regions to put harder enemies in the far rooms.

```json
{ "enemyId": "black-mold", "weight": 3, "regions": [[21, 2, 35, 25]] }
```

## Maps

Dungeon maps are in `src/game/maps/<area>.ts`. Each file uses `growMap()` from `src/game/mapBuild.ts`. It puts the old map in the top-left corner and carves new rooms (`room`), horizontal halls (`h`) and vertical halls (`v`).

`npm run check` does a walk test on each map from the spawn tile. It fails when a hotspot cannot be reached or a solid hotspot is not on a floor tile.

## Music

- `src/game/music/MusicDirector.ts` selects the music. Do not play music from a scene directly.
- An area sets its track with `"music"` in `src/data/areas/<id>.json`. FieldKit starts it when the scene starts. When the next area uses the same track, the track continues and does not restart.
- Regular fights use the area `"battleMusic"`, or `"battle"` if the area does not set one. A boss sets `"music"` in `enemies.json`.
- After a fight, the area track starts again from the beginning. A win plays `"victory"`. A loss plays `"defeat"`.
- Tracks are note data for four NES channels (pulse 1, pulse 2, triangle, noise). The notation is at the top of `src/game/music/notation.ts`. A track can use `"base"` to copy another track and change the tempo, key (`"transpose"`), mode (`"minor"`) or voices.
- To use an audio file for a track, replace its patterns with `"file": "/assets-active/audio/<name>.mp3"`.
- Volume targets (rendered loudness): area tracks about -23 dB, regular battle about -21 dB, bosses about -13 dB.
- `npm run music`: compiles every track and checks that every area and boss names a track that exists.
- `node tools/music/render.mjs <outDir> [trackId...]`: renders tracks to MP3 in headless Chromium, so you can listen without playing the game.
- Press N in game to mute or unmute. The setting is kept in localStorage.

## Checks and tuning

- `npm run check`: validates every id in the data (also loot tables, drops and textures), checks the maps, then plays quests 1 to 5 headless through the real scripts. Run it after each content change.
- `npm run tank`: quest 5 per-zone fights, the real boss run from the basement door to the Tank (shortest path through the maze) with and without each soft gate, and the Corroded Drain Valve.
- `npm run hydra`: quest 4 per-zone fights (yard, Dave's garage, each roof level) and the real boss run from the roof ladder to the Downspout. `npm run mole` is the same for quest 3.
- `npm run balance`: simulates fights per area and level. It prints win rates, HP lost, and the number of random fights to the next level. It uses `balance.json` → `areas` for the target levels and gear. Add an entry for each new area.

## Dev shortcuts

- Shift+D: start quest 1 fresh. Shift+C: clear the save. Shift+E: toggle random encounters.
- Shift+1 to Shift+9: start quest N with quests 1 to N-1 done. The game keeps the player name and the Shift+E setting. The jump replaces the save.
- `?quest=N` in the URL does the same jump at boot. Use it on a phone.
- Dev menu: on a keyboard, type Up Up Down Down Left Right Left Right B A. On a phone, swipe up, up, down, down, left, right, left, right, then tap two times. Each input must come within 2.5 seconds of the one before. The code works only on the name entry screen, the title card, the opening monologue, and in the field while the M menu is open. The menu has the quest jump, the random fight toggle, a full heal, level up, +200 Love Points, 3 of each consumable, and clear save. Quest jump and clear save need a second press. Code: `src/game/devCode.ts`, `src/scenes/DevMenuScene.ts`.

### Quest jump data

Each quest file has a `devJump` block. A new quest must add one. `npm run check` compares each jump with the headless walkthrough and fails when they do not match.

```json
"devJump": {
  "start": {
    "level": 8,
    "weapon": "plunger-of-the-gods",
    "armor": "tool-belt",
    "inventory": ["cold-coffee"],
    "cash": 60,
    "completedSteps": ["talk-to-wife-lawn"],
    "step": "inspect-lawn"
  },
  "done": {
    "flags": { "moleKingDefeated": true, "lawnFixed": true },
    "openChests": [],
    "items": ["castor-oil-pellets"]
  }
}
```

- `start`: the loadout when a jump starts this quest. Use the level and gear of a player who just finished the quest before. Stats, HP, DP and XP come from the `balance.json` level row. `step` and `completedSteps` must match what the previous quest's ending sets. `flags` is for flags that the quest's own opening sets.
- `done`: what this quest leaves after the player finishes it. A jump to a later quest applies it. Put all the story flags here, also the side quest flags. Put event chests in `openChests`. Do not put loot chests there. Put key items and found gear that the player keeps in `items`.
- In `npm run dev`, `window.__game` is the Phaser game and `window.__music` is the music director.
