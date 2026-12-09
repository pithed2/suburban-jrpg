import Phaser from "phaser";
import { generatePlaceholders } from "../game/characterDefs";
import { logger } from "../game/logger";
import { jumpToQuestGameState, loadSavedGameState, resetGameState } from "../game/session";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload(): void {
    logger.info("boot preload");

    this.load.on("loaderror", (file: Phaser.Loader.File) => {
      logger.error("asset load failed", {
        key: file.key,
        type: file.type,
        url: file.url,
      });
    });

    this.load.image("suburban-placeholder", "/assets-active/tilesets/suburban-placeholder.png");
    this.load.image("floor-options", "/assets-active/tilesets/floor-options.png");
    this.load.spritesheet(
      "interiors-free-16",
      "/assets-active/tilesets/Interiors_free/16x16/Interiors_free_16x16.png",
      {
        frameWidth: 16,
        frameHeight: 16,
      },
    );
    this.load.spritesheet(
      "house-core-16",
      "/assets-active/tilesets/Interiors_free/16x16/house_core_16x16.png",
      {
        frameWidth: 16,
        frameHeight: 16,
      },
    );
    // Quests 1-2: Andy's v1.4 sprites (48 px regular, 96 px boss, 32 px world), NES palette.
    // Checked with tools/validate_sprite.py; tint variants from scripts/art/enemy_variants.py.
    const V14 = "/assets-active/enemies/v14";
    this.load.image("heating-coil-battle", `${V14}/heating_coil.png`);
    this.load.image("dryer-boss-world", `${V14}/dryer_boss_world.png`);
    this.load.image("dryer-fixed", `${V14}/dryer_happy_world.png`);
    this.load.image("toilet-boss-world", `${V14}/toilet_boss_world.png`);
    this.load.image("dust-bunny", `${V14}/dust_bunny.png`);
    this.load.image("lint-lord", `${V14}/lint_lord.png`);
    this.load.image("icky-spider", `${V14}/icky_spider.png`);
    this.load.image("rusty-spider", `${V14}/rusty_spider.png`);
    this.load.image("damp-spider", `${V14}/damp_spider.png`);
    this.load.image("single-ply-sam", `${V14}/single_ply.png`);
    this.load.image("golden-roll", `${V14}/golden_roll.png`);
    this.load.image("olfactory-ninja", `${V14}/olfactory_ninja.png`);
    this.load.image("toothpaste-slime", `${V14}/toothpaste_slime.png`);
    this.load.image("sump-slime", `${V14}/sump_slime.png`);
    this.load.image("mold-patch", `${V14}/mold_patch.png`);
    this.load.image("black-mold", `${V14}/black_mold.png`);
    this.load.image("clogged-toilet-battle", `${V14}/clogged_toilet.png`);
    this.load.image("stink-bug", `${V14}/stink_bug.png`);
    // Quest 3 (original art, made by scripts/art/quest3_art.py)
    this.load.image("crabgrass-creeper", "/assets-active/enemies/Crabgrass_Creeper.png");
    this.load.image("dandelion-puff", "/assets-active/enemies/Dandelion_Puff.png");
    this.load.image("lawn-grub", "/assets-active/enemies/Lawn_Grub.png");
    this.load.image("fire-ant-mound", "/assets-active/enemies/Fire_Ant_Mound.png");
    this.load.image("rogue-sprinkler", "/assets-active/enemies/Rogue_Sprinkler.png");
    this.load.image("vole-lieutenant", "/assets-active/enemies/Vole_Lieutenant.png");
    this.load.image("lucky-clover", "/assets-active/enemies/Lucky_Clover.png");
    this.load.image("mole-king", "/assets-active/enemies/Mole_King.png");
    // Quest 4: Andy's v1.4 sprites. The Shingle Golem is 64x64 on purpose (large tier).
    this.load.image("gutter-slime", `${V14}/gutter_slime.png`);
    this.load.image("maple-helicopter-swarm", `${V14}/maple_helicopter_swarm.png`);
    this.load.image("soggy-tennis-ball", `${V14}/soggy_tennis_ball.png`);
    this.load.image("paper-wasp", `${V14}/paper_wasp.png`);
    this.load.image("pigeon-of-judgment", `${V14}/pigeon_of_judgment.png`);
    this.load.image("shingle-golem", `${V14}/shingle_golem.png`);
    this.load.image("lost-frisbee", `${V14}/lost_frisbee.png`);
    // Downspout Hydra (Andy, 2026-12-08): 96x96 battle sprite and a 16x16 boss-room map sprite.
    this.load.image("downspout-hydra", `${V14}/downspout_hydra.png`);
    // Phase art (Andy, 2026-12-09): left head gone at 60%, right head gone at 30%.
    this.load.image("downspout-hydra-p2", `${V14}/downspout_hydra_p2.png`);
    this.load.image("downspout-hydra-p3", `${V14}/downspout_hydra_p3.png`);
    this.load.image("downspout-hydra-world", `${V14}/downspout_hydra_world.png`);
    // Quest 5. PLACEHOLDER cards (scripts/art/quest5_art.py) until Andy's v1.4 art lands.
    // To swap one in: put Andy's PNG in v14/ and change its path here. The key stays.
    this.load.image("rust-flake", `${V14}/rust_flake.png`); // Andy, 2026-12-09
    this.load.image("pilot-light-imp", `${V14}/pilot_light_imp.png`); // Andy, 2026-12-09
    this.load.image("flue-backdraft", `${V14}/flue_backdraft.png`); // Andy, 2026-12-09
    this.load.image("rotten-egg-wisp", `${V14}/rotten_egg_wisp.png`); // Andy, 2026-12-09
    this.load.image("anode-rod-wyrm", `${V14}/anode_rod_wyrm.png`); // Andy, 2026-12-09
    this.load.image("warm-spot", `${V14}/warm_spot.png`); // Andy, 2026-12-09
    this.load.image("sediment-golem", `${V14}/sediment_golem.png`); // Andy, 2026-12-09
    this.load.image("corroded-drain-valve", `${V14}/corroded_drain_valve.png`); // Andy, 2026-12-09
    this.load.image("the-tank", `${V14}/the_tank.png`); // Andy, 2026-12-09
    this.load.image("the-tank-hot", `${V14}/the_tank_hot.png`); // Andy, 2026-12-09
    this.load.image("the-tank-world", `${V14}/the_tank_world.png`); // Andy, 2026-12-09
    this.load.spritesheet("mechanical-tiles", "/assets-active/tilesets/mechanical_16x16.png", { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("utility-tiles", "/assets-active/tilesets/utility_16x16.png", { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("store-tiles", "/assets-active/tilesets/store_16x16.png", { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("house-tiles", "/assets-active/tilesets/house_16x16.png", { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("bathroom-tiles", "/assets-active/tilesets/bathroom_16x16.png", { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("gutter-tiles", "/assets-active/tilesets/gutters_16x16.png", { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet("lawn-tiles", "/assets-active/tilesets/lawn_16x16.png", { frameWidth: 16, frameHeight: 16 });
    // Andy's v1.4 cast (2026-11-29): 32x32 faces, 32x64 walk sheets (2 frames x down/left/right/up).
    this.load.image("intro-scene", "/assets-active/props/v14/opener_background.png");
    this.load.image("car-cruiser", "/assets-active/props/v14/car_cutscene.png");
    this.load.spritesheet("biscuit-idle", "/assets-active/props/v14/biscuit_idle.png", { frameWidth: 16, frameHeight: 16 });
    for (const [key, file] of [
      ["portrait-dad", "dad"],
      ["portrait-wife", "wife"],
      ["portrait-narrator", "narrator"],
      ["portrait-dads-brain", "dads_brain"],
      ["portrait-kid", "kid"],
      ["portrait-okafor", "mrs_okafor"],
      ["portrait-clerk", "frank"],
      ["portrait-dave", "dave"],
      ["portrait-dave-son", "dave_teen_son"],
      ["portrait-mom", "mother_in_law"],
    ]) {
      this.load.image(key, `/assets-active/portraits/v14/${file}_face.png`);
    }
    for (const id of ["dad", "wife", "kid", "mrs_okafor", "frank", "dave", "dave_teen_son"]) {
      this.load.spritesheet(`walk-${id}`, `/assets-active/characters/v14/${id}_walk.png`, { frameWidth: 16, frameHeight: 16 });
    }
    this.load.image("circuit-breaker", "/assets-active/props/circuit_breaker.png");
    this.load.image("safety-sticker", "/assets-active/props/safety_sticker.png");
    this.load.image("stairs-up", "/assets-active/props/stairs_up.png");
    this.load.image("stairs-down", "/assets-active/tilesets/Stairs_Down.png");
    this.load.image("garage-door", "/assets-active/tilesets/Door_Single.png");
    this.load.bitmapFont(
      "dialogue-8x8",
      "/assets-active/fonts/round_6x6.png",
      "/assets-active/fonts/round_6x6-native.xml",
    );
    this.load.tilemapTiledJSON("house-map",     "/assets-active/maps/house.json");
    this.load.tilemapTiledJSON("basement-map",  "/assets-active/maps/basement.json");
    this.load.tilemapTiledJSON("garage-map",    "/assets-active/maps/garage.json");
    this.load.tilemapTiledJSON("new-house-map", "/assets-active/maps/new-house.json");

    this.load.spritesheet(
      "dad-bob-idle",
      "/assets-active/tilesets/Characters_free/Bob_idle_16x16.png",
      {
        frameWidth: 16,
        frameHeight: 32,
      },
    );

    this.load.spritesheet(
      "wife-amelia-idle",
      "/assets-active/tilesets/Characters_free/Amelia_idle_16x16.png",
      {
        frameWidth: 16,
        frameHeight: 32,
      },
    );

    this.load.spritesheet(
      "dungeon-16",
      "/assets-active/tilesets/0x72_16x16DungeonTileset.v5.png",
      {
        frameWidth: 16,
        frameHeight: 16,
      },
    );

    this.load.spritesheet(
      "sixteen-pixel",
      "/assets-active/vendor/16Pixel/16%20Pixel%20Assets.png",
      {
        frameWidth: 16,
        frameHeight: 16,
      },
    );

    // ── Character sheets (16×16 px/frame, RPG Maker VX layout) ─────────────────
    // Path: public/assets-active/characters/ → served at /assets-active/characters/
    // Layout per file: 3 walk-frames × 4 direction-rows per character block (48×64 px)
    // Multiple characters packed side-by-side — charSlot in characterDefs.ts picks the right one.
    // Garage tileset as a spritesheet so GarageScene can use individual frame indices.
    // Loaded alongside "ts-garage" (plain image) which TiledRoom uses separately.
    this.load.spritesheet(
      "garage-ts",
      "/assets-active/tilesets/Interiors_free/16x16/garage_basement_16x16.png",
      { frameWidth: 16, frameHeight: 16 },
    );

    const CHAR_PATH = "/assets-active/characters";
    const charSheet = (key: string, file: string) =>
      this.load.spritesheet(key, `${CHAR_PATH}/${file}`, { frameWidth: 16, frameHeight: 16 });

    charSheet("chars-generic",  "01-generic.png");   // 5 chars/row × 2 rows = 10 characters
    charSheet("chars-bard",     "02-bard.png");       // 4 chars/row × 2 rows =  8 characters
    charSheet("chars-soldier",  "03-soldier.png");    // 4 chars/row × 2 rows =  8 characters
    charSheet("chars-scout",    "04-scout.png");      // 4 chars/row × 2 rows =  8 characters
    charSheet("chars-devout",   "05-devout.png");     // 4 chars/row × 2 rows =  8 characters
    charSheet("chars-conjurer", "06-conjurer.png");   // 4 chars/row × 2 rows =  8 characters
    this.load.spritesheet("actors-4", "/assets-active/full_set/Characters/Actors_4.png", {
      frameWidth: 32,
      frameHeight: 48,
    });

    // Chest / treasure sprites (RPG Maker VX character sheet, 32×32 frames)
    this.load.spritesheet("chests", "/assets-active/full_set/Characters/Chests.png", {
      frameWidth: 32, frameHeight: 32,
    });
    this.load.spritesheet("full-set-doors", "/assets-active/full_set/Characters/!Doors.png", {
      frameWidth: 32, frameHeight: 32,
    });

    // Misc object sprites — "!other.png" from the full_set character set
    // 384×256 at 32×32 per frame = 12 cols × 8 rows = 96 frames
    // Circuit breaker panel: rows 5–8, cols 1–3 (RPG Maker 1-indexed)
    //   → row 5 col 1 = frame 48 (off)
    //   → row 7 col 3 = frame 74 (on)
    this.load.spritesheet("obj-other", "/assets-active/full_set/Characters/!other.png", {
      frameWidth: 32, frameHeight: 32,
    });

    // ── Interiors_free 16×16 tilesets (used by TiledRoom / new-house map) ───────
    // house-core-16 is already loaded above as a spritesheet; Phaser will use
    // the base texture for the tilemap so we don't need a second load.
    const INT = "/assets-active/tilesets/Interiors_free/16x16";
    this.load.image("ts-garage",   `${INT}/garage_basement_16x16.png`);
    this.load.image("ts-props",    `${INT}/props_interactables_16x16.png`);
    this.load.image("ts-exterior", `${INT}/suburb_exterior_16x16.png`);

    // full_set RPG-Maker-style tilesets (32×32 tiles)
    this.load.spritesheet(
      "full-set-int-a2",
      "/assets-active/full_set/Tilesets/Int-A2.png",
      { frameWidth: 32, frameHeight: 32 },
    );
    this.load.spritesheet(
      "full-set-int-a4",
      "/assets-active/full_set/Tilesets/Int-A4.png",
      { frameWidth: 32, frameHeight: 32 },
    );
    this.load.spritesheet(
      "full-set-int-b",
      "/assets-active/full_set/Tilesets/Int-B.png",
      { frameWidth: 32, frameHeight: 32 },
    );
    this.load.spritesheet(
      "full-set-int-c",
      "/assets-active/full_set/Tilesets/Int-C.png",
      { frameWidth: 32, frameHeight: 32 },
    );
    this.load.spritesheet(
      "kitchen-props",
      "/assets-active/tilesets/kitchen_LRK.png",
      { frameWidth: 16, frameHeight: 16 },
    );
  }

  /** Draws a tiny wrench icon for use in the inventory / item UI. */
  private generateWrenchIcon(): void {
    if (this.textures.exists("icon-wrench")) return;
    const g = this.add.graphics().setVisible(false);
    // Handle grip (dark)
    g.fillStyle(0x4b3621, 1);
    g.fillRect(1, 9, 6, 3);
    // Shaft
    g.fillStyle(0x9ca3af, 1);
    g.fillRect(5, 7, 8, 3);
    // Head jaw top
    g.fillRect(11, 4, 4, 3);
    // Head jaw bottom
    g.fillRect(11, 10, 4, 3);
    // Head bridge
    g.fillRect(13, 7, 2, 3);
    // Highlight
    g.fillStyle(0xd1d5db, 1);
    g.fillRect(6, 7, 6, 1);
    g.generateTexture("icon-wrench", 18, 16);
    g.destroy();
    this.textures.get("icon-wrench").setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  create(): void {
    logger.info("boot create");

    this.textures
      .get("dialogue-8x8")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("heating-coil-battle")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("dryer-boss-world")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("dust-bunny").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("single-ply-sam").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("olfactory-ninja").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("toothpaste-slime").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("mold-patch").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("clogged-toilet-battle").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("stink-bug").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("dryer-fixed").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("icky-spider").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("intro-scene").setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const key of ["portrait-dad", "portrait-wife", "portrait-narrator", "portrait-dads-brain"]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.textures
      .get("circuit-breaker")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("safety-sticker")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("stairs-up")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("stairs-down")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("garage-door")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("dungeon-16")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("dad-bob-idle")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("wife-amelia-idle")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures
      .get("house-core-16")
      .setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const key of ["chars-generic","chars-bard","chars-soldier","chars-scout","chars-devout","chars-conjurer","actors-4"]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    for (const key of ["ts-garage", "ts-props", "ts-exterior", "garage-ts"]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }

    this.textures.get("full-set-int-a2").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("full-set-int-a4").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("full-set-int-b").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("full-set-int-c").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("kitchen-props").setFilter(Phaser.Textures.FilterMode.NEAREST);

    this.textures.get("chests").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("full-set-doors").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get("obj-other").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.generateWrenchIcon();

    // Generate procedural placeholder character sheets.
    // Replace with real sprites by following the instructions in characterDefs.ts.
    generatePlaceholders(this);

    loadSavedGameState() ?? resetGameState();
    // Dev: ?quest=N starts quest N with earlier quests done (same as Shift+N)
    // and skips the title screen.
    const jumpTo = Number(new URLSearchParams(window.location.search).get("quest"));
    if (jumpTo >= 1 && jumpToQuestGameState(jumpTo)) {
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
      this.scene.start("NeighborhoodScene");
      return;
    }
    // Title screen: CONTINUE the save or start a NEW GAME.
    this.scene.start("TitleScene");
  }
}
