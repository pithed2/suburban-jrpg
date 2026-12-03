# Character and scene art briefs: quests 1 to 4

Status: briefs for Andy to generate from. Nothing here is built. Date: 2026-11-29.

Legend: **[sourced]** facts come from the repo (file named). **[invented]** is a suggestion. Change it freely.

## Shared spec

- **Palette:** NES master palette only: tools/nes-palette.json (55 colors). Hex codes below come from it.
- **Pixels:** Alpha 0 or 255 only. No half-transparent pixels. Indexed PNG-8.
- **Outline:** 1 px outline in 000000.
- **Face:** 32x32 px face, head and shoulders, 3/4 view turned to face RIGHT. The game can mirror it. Transparent background. Up to about 8 colors plus outline.
- **Walk set:** 32x64 px sheet of 16x16 frames: 2 columns (step A, step B) x 4 rows. Row order top to bottom: down, left, right, up. Transparent background. 3 or 4 colors plus outline per character, like a real NES sprite.
- **Idle (Biscuit):** 32x16 px sheet: 2 frames of 16x16 side by side.
- **Tiles:** 16x16 px each. Opaque unless it is an overlay. Same NES palette.
- **Workflow:** Generate large, then snap to size and palette with tools/validate_sprite.py (snap, then check). This is how stink_bug_v14 was made.
- **Style suffix:** Add this to every prompt: NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.

## Open questions (not decided)

- Is 'the kid' (quests 1, 4 and 7) the same person as 'the teen' (quest 6)? Not decided. If two people, add one face and one walk set for the teen.
- bathroom.json says 'the kids' (plural). One child or two?
- Narrator gnome vs the quest 8 Lawn Gnome Enforcer enemy.
- Day or night for the Dome Hepot trip.

## Characters

### 1. Dad

**Make:** Face 32x32, Walk set 32x64

**Role:** Player character. On screen in every scene. Speaker DAD. The player names him at the start.

**Replaces:** Stock walker (01-generic.png slot 0) and the painted 256 px portrait (portraits/dad.png).

**From the repo [sourced]:**

- Look from portraits/dad.png and the Dome Hepot cutscene (props/HD_Cut_Scene.png): white or light grey trucker cap worn BACKWARDS with a navy brim, short brown hair, full short brown beard, denim jacket, black t-shirt.
- Intro is 'a man of considerable dad energy' asleep in front of the TV (StoryIntroScene.ts).
- Treats small problems as epic. Says 'Son of a biscuit' instead of swearing. 'Feeling a little swole, honestly.' (dialogue.json, fix-dryer.json).

**Look:**

- Age about 40 to 45 [invented].
- Solid build, a little soft in the middle [invented].
- Backwards cap: in the down view the brim is hidden behind the head; in the up view the navy brim shows at the back of the head.
- Denim jacket open over the black t-shirt. Jeans a darker blue than the jacket [jeans invented].

**Expression:** Face: confident half-smirk, one eyebrow up. The look of a man who has not read the manual and will not.

**Colors (NES hex):** `F8F8F8` cap crown, `BCBCBC` cap shade, `0000BC` cap brim, jeans, `0058F8` denim jacket, `881400` hair, beard, `F0D0B0` skin, `FCA044` skin shade, `000000` t-shirt, outline

**Prompt, face:**

```
Pixel art portrait of a bearded suburban dad, about 42, white trucker cap worn backwards with a navy brim, short brown hair, full short brown beard, denim jacket over a black t-shirt, confident half-smirk with one eyebrow raised, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Prompt, walk set:**

```
Tiny top-down RPG walking sprite sheet of a bearded dad in a backwards white cap with navy brim, denim jacket, black t-shirt, dark jeans. 4 directions (down, left, right, up), 2 walking frames each, 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- Keep the beard. At 16x16 the beard and the backwards cap are the only things that make him read as Dad.

### 2. Wife

**Make:** Face 32x32, Walk set 32x64

**Role:** Quest giver and check-in at home between quests. Speaker WIFE. In every quest so far.

**Replaces:** Stock walker (actors-4 slot 4, a 32x48 still) and the painted portrait (portraits/wife.png).

**From the repo [sourced]:**

- Look from portraits/wife.png: long wavy dark brown hair past the shoulders, gold hoop earrings, purple top, warm smile.
- Character rule (docs/foundation.md): competent, practical, slightly exhausted, holding everything together. Not a nagging sitcom spouse.
- Dry lines: 'I will be impressed for at least the next ninety seconds.' 'It should.' (fix-dryer.json).
- She takes the calls from her mother (fix-bathroom.json).

**Look:**

- Age about 40 [invented].
- Average build.
- Long wavy hair is her silhouette at 16x16. Keep it below the shoulders in every direction.
- Purple top, dark jeans [jeans invented]. Optional coffee mug in hand [invented, may not read at 16x16].

**Expression:** Face: patient half-smile, eyes a little tired, one eyebrow slightly raised. Warm, not stern.

**Colors (NES hex):** `503000` hair, `881400` hair light, `FCA044` skin, `E45C10` skin shade, `6844FC` top, `4428BC` top shade, `F8B800` hoop earring, `000000` outline

**Prompt, face:**

```
Pixel art portrait of a woman about 40, long wavy dark brown hair past her shoulders, gold hoop earrings, purple top, patient half-smile, slightly tired eyes, one eyebrow a little raised, warm and competent, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Prompt, walk set:**

```
Tiny top-down RPG walking sprite sheet of a woman with long wavy dark brown hair, purple top, dark jeans. 4 directions (down, left, right, up), 2 walking frames each, 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- Her purple must not match the Brain's pink or the mother-in-law's plum. Check them side by side.

### 3. The kid

**Make:** Face 32x32, Walk set 32x64

**Role:** Says one line offscreen at the end of quest 1: 'Hey Dad, the toilet is doing that thing again.' Speaker KID. Gets the Label Maker in quest 7 (outline).

**Replaces:** Nothing. No art yet.

**From the repo [sourced]:**

- One line in fix-dryer.json. No portrait, no sprite.
- bathroom.json says 'the kids' (plural): a missing rubber ducky and an Ernie song. That points to a young child, not a teen.
- quest-outline.md, quest 4: 'It has been up here since the kid was 6.' So the kid is older than 6.

**Look:**

- Age about 8 to 10 [invented, from the clues above].
- Gender not set in the repo. Brief is neutral; you pick.
- Messy brown hair, same brown as Dad [invented].
- Oversized striped t-shirt, shorts, untied sneakers [invented].
- Optional prop for the face: the rubber ducky from the bathroom [invented tie-in].

**Expression:** Face: gap-toothed grin, wide eyes. Delivers bad news cheerfully.

**Colors (NES hex):** `881400` hair, `F0D0B0` skin, `FCA044` skin shade, `F83800` shirt stripe, `F8F8F8` shirt, `0058F8` shorts, `F8D878` rubber ducky, `000000` outline

**Prompt, face:**

```
Pixel art portrait of a cheerful kid about 9, messy brown hair, gap-toothed grin, wide eyes, oversized red and white striped t-shirt, holding a yellow rubber duck, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Prompt, walk set:**

```
Tiny top-down RPG walking sprite sheet of a small kid with messy brown hair, red and white striped t-shirt, blue shorts, sneakers. 4 directions (down, left, right, up), 2 walking frames each, 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- OPEN, NOT DECIDED: is this kid the same person as the teen in quest 6? If yes, this brief is wrong and the kid should be a teen. If no, the quest 6 teen needs one more face and walk set.
- OPEN: 'the kids' in bathroom.json says there is more than one child. Decide if a second child exists or change the line.

### 4. Mrs. Okafor

**Make:** Face 32x32, Walk set 32x64

**Role:** Neighbor across the back fence. Quest 3 side quest giver (find her cat Biscuit). Gives the Castor Oil Pellets. Signs the petition in quest 8 (outline). Speaker MRS. OKAFOR.

**Replaces:** Stock walker (05-devout.png slot 0). No face yet.

**From the repo [sourced]:**

- Widow: 'My late husband swore by these. He also swore at the moles.' (backyard.json).
- Dry and blunt: 'Your lawn looks like the moon, dear.' 'Orange, rude, answers to nothing.' Calls Dad 'dear'.
- 'Mrs. Okafor from next door leans over the fence. She has been there the whole time.'

**Look:**

- Age about 70 [invented].
- Deep brown skin [invented; the Okafor name is Igbo, your call].
- Short grey natural hair or a patterned head wrap [invented, pick one].
- Round reading glasses low on the nose [invented].
- Green gardening cardigan, garden gloves [invented].

**Expression:** Face: looks at Dad over the top of her glasses. Unimpressed but fond. She has seen worse lawns, but not many.

**Colors (NES hex):** `881400` skin, `503000` skin shade, `BCBCBC` hair, `F8F8F8` hair light, glasses glint, `00A844` cardigan, `005800` cardigan shade, `000000` outline, glasses frame

**Prompt, face:**

```
Pixel art portrait of a woman about 70 with deep brown skin, short grey natural hair, round reading glasses low on her nose, green cardigan, looking over her glasses with a dry, unimpressed but fond expression, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Prompt, walk set:**

```
Tiny top-down RPG walking sprite sheet of an older woman with short grey hair, round glasses, green cardigan, dark skirt, garden gloves. 4 directions (down, left, right, up), 2 walking frames each, 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- She mostly stands at the fence. If you skip walk frames, the down-facing still is the one the player sees.
- Keep her look respectful and specific to her lines, not a stereotype.

### 5. Dome Hepot clerk

**Make:** Face 32x32, Walk set 32x64

**Role:** Shopkeeper behind the service counter at Dome Hepot (quest 1 on). Comes back in quest 8 to sign the petition (outline).

**Replaces:** Stock walker (03-soldier.png slot 0, an armored soldier). No face yet.

**From the repo [sourced]:**

- Runs the store shop (homedepot.json, HardwareStoreScene.ts). No lines of his own yet.
- Store color is orange (HD_Cut_Scene.png, store_16x16.png).
- 'The path to THEE Dome Hepot. A path Dad knows all too well.' (HDCutScene.ts). Dad is a regular.

**Look:**

- Age about 55 [invented].
- Grey push-broom mustache, bald on top with grey sides [invented].
- Orange store apron over a grey shirt, white name tag, pencil behind the ear, tape measure on the apron [invented].
- The apron logo, if any, is a small dome shape. Do not copy a real store logo.

**Expression:** Face: deadpan, one eyebrow up. He knows Dad by name and knows what Dad is about to buy. Calm, never rushed.

**Colors (NES hex):** `E45C10` apron, `F83800` apron light, `7C7C7C` shirt, `BCBCBC` mustache, hair, `F0D0B0` skin, `FCA044` skin shade, `F8F8F8` name tag, `000000` outline

**Prompt, face:**

```
Pixel art portrait of a hardware store clerk about 55, bald on top with grey sides, grey push-broom mustache, pencil behind his ear, orange work apron over a grey shirt, white name tag, deadpan expression with one eyebrow raised, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Prompt, walk set:**

```
Tiny top-down RPG walking sprite sheet of an older man with a grey mustache, bald head, orange work apron over a grey shirt. 4 directions (down, left, right, up), 2 walking frames each, 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- He has no name in the repo. A name on the tag would give him lines in quest 8. Your call.

### 6. Dave

**Make:** Face 32x32, Walk set 32x64

**Role:** Next-door neighbor, quest 4. His garage is a short dungeon. Side quest giver (son's drone). Gives the Gutter Scoop. Unlocks the Call Dave skill (outline).

**Replaces:** Nothing. Not built yet. Outline only.

**From the repo [sourced]:**

- Borrowed Dad's extension ladder in 2019. His garage is full of other things he borrowed (quest-outline.md).
- 'Keep it. And the ladder. I think the ladder was yours anyway.' It was.
- Call Dave skill: 'Dave shows up, says one sentence, and hits the enemy with something he borrowed.'
- Also named in docs/foundation.md (Call Dave).

**Look:**

- Age about 45 [invented].
- Tall and lanky, so he never looks like Dad at 16x16 [invented].
- Sunglasses pushed up on his head, faded red polo, khaki cargo shorts, white socks with sandals [invented].
- Signature prop for the face: something of Dad's, like a hedge trimmer or a cordless drill [invented].

**Expression:** Face: big easy grin, zero guilt. Friendly, relaxed, does not notice anything is wrong.

**Colors (NES hex):** `A81000` polo, `F85898` polo light, `AC7C00` cargo shorts, `F8D878` shorts light, `503000` hair, `F0D0B0` skin, `FCA044` skin shade, `000000` sunglasses, outline

**Prompt, face:**

```
Pixel art portrait of a lanky friendly neighbor about 45, short brown hair, sunglasses pushed up on his head, faded red polo shirt, big easy guilt-free grin, holding a borrowed cordless drill, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Prompt, walk set:**

```
Tiny top-down RPG walking sprite sheet of a tall lanky man with sunglasses on his head, red polo, khaki cargo shorts, white socks and sandals. 4 directions (down, left, right, up), 2 walking frames each, 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- Quest 4 is not built. If the outline changes, check this brief again.

### 7. Dave's teen son

**Make:** Face 32x32, Walk set 32x64

**Role:** Quest 4. Flew a drone onto Dad's roof. The drone is the side quest item that earns the Gutter Scoop (outline).

**Replaces:** Nothing. Not built yet. Outline only.

**From the repo [sourced]:**

- 'Dave's teenage son flew a drone onto the roof. It is on the chimney peak.' (quest-outline.md). Nothing else.

**Look:**

- Age about 15 [invented].
- Teal hoodie, hood down, headphones around his neck [invented].
- Holds a drone controller with both hands [invented].
- Tall like Dave, slouched [invented].
- Must look different from Dad's own kid or teen. Use different hair and hoodie colors.

**Expression:** Face: eyes on the controller, not on Dad. Mild embarrassment he will not admit.

**Colors (NES hex):** `008888` hoodie, `00E8D8` hoodie light, `F8B800` hair (blond) [invented], `F0D0B0` skin, `FCA044` skin shade, `7C7C7C` headphones, controller, `000000` outline

**Prompt, face:**

```
Pixel art portrait of a teenage boy about 15, shaggy blond hair, teal hoodie, headphones around his neck, holding a drone remote controller, looking down at the controller with mild embarrassment, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Prompt, walk set:**

```
Tiny top-down RPG walking sprite sheet of a slouching teenage boy with blond hair, teal hoodie, headphones around his neck, jeans. 4 directions (down, left, right, up), 2 walking frames each, 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- The quest 6 teen is Dad's own kid. This is a different teen. Do not reuse his colors there.

### 8. Dad's Brain

**Make:** Face 32x32

**Role:** Dad's inner voice. Speaker DAD'S BRAIN. Comments in story scenes in every quest. Narrates quest 3 'like a war documentary' (outline).

**Replaces:** portraits/brain.png, which is a man with a brain for a head in a Dad-like shirt. It reads as Dad. This brief is a plain pink brain.

**From the repo [sourced]:**

- Lines: 'Four days. She waited four days to mention it. This is a political move.' 'We fight for the lasagna.' 'Side quest. Cat in a hole. Reward for the moles. Do it.'
- Tone: tactical, short sentences, mission briefings.

**Look:**

- A pink brain, side view, front of the brain facing right.
- No body, no face of Dad, no cap, no beard, no shirt.
- Two small determined eyes and one furrowed brow line on the front lobe [invented; leave them off if it gets busy].
- Optional: a tiny headset microphone, like a mission commander [invented].

**Expression:** Focused and intense. Takes a cat in a hole as seriously as a war.

**Colors (NES hex):** `F8A4C0` brain, `F85898` folds, `E40058` deep folds, shade, `F8F8F8` highlight, eye white, `000000` outline, pupils

**Prompt, face:**

```
Pixel art icon of a cartoon pink human brain, side view facing right, clear folds, two small determined eyes and a furrowed brow on the front, no body, no face, no hair, intense and focused expression. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- Test it at 1x next to the Dad face. If you can mistake one for the other, add more pink and remove details.

### 9. Mother-in-law

**Make:** Face 32x32

**Role:** The wife's mother. Phones in quest 1 and 3. Arrives in quest 10. The final boss, The White Glove, is her judgment, not her (outline).

**Replaces:** Nothing. No art yet.

**From the repo [sourced]:**

- 'You know how my mother gets.' (StoryIntroScene.ts). She is the wife's mother.
- 'She says she's going to do the walk around the property, like always.' (fix-bathroom.json). 'She wants to know if the gutters are clean.' (reclaim-lawn.json).
- Ending: she steps in, looks around and says one small kind thing (quest-outline.md). Rule: no cruelty (foundation.md).

**Look:**

- Age about 68 [invented].
- Neat silver bob, every hair in place [invented].
- Pearl earrings, plum cardigan with a brooch [invented].
- Holds a phone to her ear, since she only phones until quest 10 [invented].
- Optional tie-in: one white glove on the hand that holds the phone, a hint of the final boss [invented].
- Same brown eyes as the wife [invented].

**Expression:** Face: one eyebrow up, lips pressed. Polite and exacting. Not a villain. She has standards, and she loves her daughter.

**Colors (NES hex):** `BCBCBC` hair, `F8F8F8` hair light, pearls, glove, `940084` cardigan, `D800CC` cardigan light, `FCA044` skin, `E45C10` skin shade, `000000` phone, outline

**Prompt, face:**

```
Pixel art portrait of a polished older woman about 68, neat silver bob, pearl earrings, plum cardigan with a brooch, holding a phone to her ear with a white-gloved hand, one eyebrow raised, lips pressed, polite and exacting, not mean, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- She needs a walk set for quest 10 only. Not in this batch.
- If you draw the face without the phone, the same face works in quest 10.

### 10. Narrator (garden gnome)

**Make:** Face 32x32

**Role:** Speaker NARRATOR. The most common speaker in the game (scene setup in every area). Only if the gnome stays.

**Replaces:** portraits/narrator.png, a painted garden gnome.

**From the repo [sourced]:**

- Look from portraits/narrator.png: red pointed hat, white beard and mustache, green tunic, brown belt.
- A gnome tile is in the backyard and in the Mole King's throne room (lawnTiles.ts gnome, BackyardScene.ts, TunnelScene.ts). The narrator can be that gnome.

**Look:**

- Classic garden gnome: tall red pointed hat, long white beard, round nose, green tunic, belt [sourced].
- Slight chip in the hat tip, like a real yard gnome that has been through winters [invented].

**Expression:** Face: eyes half closed, small knowing smile. A storyteller who has watched this house for years.

**Colors (NES hex):** `F83800` hat, `A81000` hat shade, `F8F8F8` beard, `BCBCBC` beard shade, `00A800` tunic, `005800` tunic shade, `F0D0B0` skin, `000000` outline

**Prompt, face:**

```
Pixel art portrait of a garden gnome, tall red pointed hat with a small chip in the tip, long white beard, round nose, green tunic, eyes half closed with a small knowing smile, storyteller, head and shoulders, 3/4 view turned to face right. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- Quest 8 has an enemy called Lawn Gnome Enforcer (outline). A gnome narrator plus a gnome enemy can confuse the player, or it can be a joke. Decide before quest 8.

### 11. Biscuit the cat

**Make:** Idle 32x16

**Role:** Mrs. Okafor's cat, quest 3. Held by a Vole Lieutenant in the tunnels. Dad carries him back.

**Replaces:** lawn_16x16.png tile 16 (cat), placed as a map tile in TunnelScene.ts.

**From the repo [sourced]:**

- Orange male cat. 'Orange, rude, answers to nothing.' (backyard.json).
- 'An orange cat sits on a rusty sprinkler valve. He looks bored.' 'The cat walks over and sits on Dad's foot. His collar says BISCUIT.' (tunnels.json).
- 'Biscuit hangs there like a wet coat.' 'Biscuit is asleep on the dryer.' (backyard.json).

**Look:**

- Orange tabby, a bit chunky [chunky invented].
- Sits facing the camera (down view), tail around his feet.
- Red collar with a small gold tag [colors invented].
- Half-closed bored eyes.

**Expression:** Bored. Not scared of the voles. Not grateful to Dad.

**Colors (NES hex):** `FCA044` fur, `E45C10` stripes, shade, `F0D0B0` muzzle, chest, `A81000` collar, `F8B800` tag, `000000` outline

**Prompt, idle:**

```
Tiny pixel art sprite of a chunky orange tabby cat sitting and facing the viewer, red collar with a gold tag, half-closed bored eyes, tail around its feet. Two idle frames: frame 1 still, frame 2 the tail tip flicks and the eyes blink slowly. 16x16 frames. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- Optional extra: a 16x16 'carried' frame, the cat hanging limp 'like a wet coat', for the return scene.
- The cat is a map tile now. A 2-frame idle needs a small code change to play as a sprite.

## Tile scenes (replace the painted cutscenes)

### A. Opener: living room

**Role:** Replaces the drawn intro (props/Intro.png) with a tile scene. Dad asleep in his recliner in front of the TV. Lines play in the normal dialogue box.

**From the repo [sourced]:**

- Script (StoryIntroScene.ts): 'Saturday afternoon. A man of considerable dad energy inspects the backs of his eyelids.' The wife says his name. Dad: '[snort] I was watching that.'
- props/Intro.png: Dad leaned back in a recliner, footrest out, drink can in hand, table lamp, TV, Zzz.
- The house tileset already has living floor, wall, window, picture, TV, TV stand, 3-tile couch, rug, coffee table, bookshelf, plant, end table (houseTiles.ts).

**Art to make:**

| Item | Size | Description |
| --- | --- | --- |
| Recliner, upright, empty | 16x16 | Brown vinyl recliner seen from 3/4 top-down, facing left toward the TV. Used after Dad gets up. |
| Recliner, reclined, Dad asleep | 32x16 | Same recliner with the footrest out. Dad lies back, cap tipped, mouth open, one hand on a drink can on his chest. Faces left. 2 frames: chest up and chest down. |
| Zzz bubble | 16x16 | Three small Z letters in a rising curve. 2 frames that bob. |
| Floor lamp | 16x32 | Tall lamp with a cream shade, warm light dot on the floor [invented, Intro.png has a table lamp]. |
| TV picture, on | 16x16 | Overlay for the existing TV tile: a green field with a tiny ball, so he was watching sports [invented]. 2 frames that flicker. |

**Colors (NES hex):** `881400` recliner, `503000` recliner shade, `F8D878` lamp shade, `FCE0A8` lamp glow, `58D854` TV picture, `F8F8F8` Zzz

**Prompt:**

```
Pixel art tiles for a top-down 16x16 RPG house: a brown vinyl recliner facing left, and the same recliner reclined with the footrest out and a bearded dad in a backwards white cap asleep in it, mouth open, a drink can on his chest. Plus a tall floor lamp with a cream shade and a small rising 'Zzz'. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- The existing house tiles (scripts/art/house_art.py) use free RGB colors, not the NES palette. New tiles on the NES palette will not match them exactly. Either snap the house tiles to NES later, or match the house colors now.
- The script stays in StoryIntroScene.ts. Only the background changes.

### B. Dome Hepot trip: street and store front

**Role:** Replaces the painted cutscene (props/HD_Cut_Scene.png). Dad's car rolls along a short street map and stops at the Dome Hepot store front. Then the store interior loads.

**From the repo [sourced]:**

- Script (HDCutScene.ts): 'Dad jumps in the old cruiser, keys jangling with purpose.' 'The path to THEE Dome Hepot. A path Dad knows all too well.'
- HD_Cut_Scene.png: dark slate SUV with wood-grain side panels and a roof rack, Dad at the wheel in his cap. Store: orange front with a stepped top edge, an orange and white checker awning, glass doors, pallets of goods, shrubs, a lamp post, a parking lot.
- The store interior already has glass door, mat, cart and pallet tiles (storeTiles.ts).

**Art to make:**

| Item | Size | Description |
| --- | --- | --- |
| Car, side view, facing right | 32x16 | The old cruiser: boxy SUV, dark slate body, wood-grain side panel, roof rack, Dad's backwards cap visible in the driver window. 2 frames: wheels turn and the body bobs 1 px. The game mirrors it for left. |
| Car, parked | 32x16 | Same car, still. Optional: brake light on. |
| Road | 16x16 set | Asphalt, asphalt with a yellow center dash, curb edge top and bottom, sidewalk, driveway cut. Grass can reuse lawn_16x16 grass. |
| Parking lot | 16x16 set | Asphalt, white parking stripe, curb island, lamp post (16x32), shrub. |
| Store wall | 16x16 set | Orange wall face, wall top with the stepped edge (left end, middle, step up, right end), darker orange base trim. |
| Sign | 64x16 (4 tiles) | DOME HEPOT in white block letters on the orange wall, 5 px tall letters. A small dome shape before the words [invented]. Do not copy a real store logo. |
| Awning | 16x16 set | Orange and white checker awning: left end, middle, right end. |
| Entrance | 32x32 (2x2 tiles) | Glass sliding doors under the awning, dark blue glass, light frame. Match the interior glass door tile. |
| Outdoor stock | 16x16 set | Pallet of bagged mulch, rack of plants, cart corral. The interior pallet and cart tiles can be reused if they read outdoors. |

**Colors (NES hex):** `004058` car body, `7C7C7C` car trim, lamp post, `AC7C00` wood panel, `881400` wood grain, `E45C10` store wall, `F83800` wall light, awning, `F8F8F8` sign letters, stripes, `787878` asphalt [use one grey for both], `BCBCBC` curb, sidewalk, `0000BC` door glass

**Prompt:**

```
Pixel art for a top-down 16x16 RPG town map: a boxy old SUV with dark slate paint, wood-grain side panels and a roof rack, side view facing right, a bearded driver in a backwards white cap. Also tiles for a big-box hardware store front: orange wall with a stepped top edge, white block-letter sign 'DOME HEPOT', orange and white checker awning, glass sliding doors, pallets of mulch, a parking lot with white stripes, a lamp post and shrubs. NES 8-bit pixel art, classic 1986 console JRPG style, flat colors, 1-pixel black outline, hard pixel edges, no anti-aliasing, no gradients, no dithering, original character, single subject centered, plain solid one-color background, no scenery, no text.
```

**Notes:**

- The painted cutscene is at night. The intro says 'Saturday afternoon'. Day fits the story better. Your call.
- Image generators do not spell well. Draw the sign letters by hand or use the game's pixel font.
- A short street map needs a few house fronts at the edge. lawn_16x16 siding and fence tiles can fill that for now.

## Code changes the new art needs

- Walk sheets: the engine reads 3 frames per direction now (characterDefs.ts, sheet(key, n) with framesPerDir 3). A 32x64 sheet with 2 frames needs sheet(key, 1, 2). Small change.
- Faces: DialogueBox.ts draws portraits at 34x34, not 32x32. A 32 px face scaled to 34 px blurs the pixels. Change setDisplaySize to 32x32.
- Speakers KID, MRS. OKAFOR, CLERK and MOM are not in PORTRAIT_KEYS (DialogueBox.ts). New faces need new keys.
- Biscuit is a map tile. The 2-frame idle needs a sprite or an animated tile.

## Confidence and caveats

- Sourced facts: 0.9. Each one names its file.
- Invented looks (ages, clothes, props): 0.5. They fit the lines, but they are guesses.
- Quest 4 characters (Dave, his son): 0.6. They come from the outline only. Quest 4 is not built.
- Palette hex codes: 0.85. All are in tools/nes-palette.json. A generator will not hit them exactly; the snap step fixes that.
- Image generators cannot draw a true 16x16 or 32x32. Expect to clean up by hand after the snap, most of all eye whites and the outline.
