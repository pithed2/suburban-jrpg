import Phaser from "phaser";
import { BackyardScene } from "./scenes/BackyardScene";
import { BasementScene } from "./scenes/BasementScene";
import { BathroomScene } from "./scenes/BathroomScene";
import { BattleScene } from "./scenes/BattleScene";
import { BootScene } from "./scenes/BootScene";
import { DevMenuScene } from "./scenes/DevMenuScene";
import { GarageScene } from "./scenes/GarageScene";
import { HDCutScene } from "./scenes/HDCutScene";
import { HardwareStoreScene } from "./scenes/HardwareStoreScene";
import { NameEntryScene } from "./scenes/NameEntryScene";
import { NeighborhoodScene } from "./scenes/NeighborhoodScene";
import { StoryIntroScene } from "./scenes/StoryIntroScene";
import { TileRoomScene } from "./scenes/TileRoomScene";
import { TunnelScene } from "./scenes/TunnelScene";
import { installDevCode } from "./game/devCode";
import { installGlobalErrorLogging, logger } from "./game/logger";
import "./styles.css";

installGlobalErrorLogging();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#1f2933",
  pixelArt: true,
  roundPixels: true,
  render: {
    antialias: false,
    antialiasGL: false,
    pixelArt: true,
    roundPixels: true,
  },
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 320,
    height: 180,
    zoom: 3,
  },
  scene: [BootScene, NameEntryScene, StoryIntroScene, NeighborhoodScene, BasementScene, GarageScene, TileRoomScene, HDCutScene, HardwareStoreScene, BathroomScene, BackyardScene, TunnelScene, BattleScene, DevMenuScene],
};

logger.info("starting game", { width: 320, height: 180, zoom: 3 });
const game = new Phaser.Game(config);

// Secret code (Konami on a keyboard, swipes + taps on a phone) opens the dev menu.
installDevCode(game, () => DevMenuScene.open(game));

// Dev builds expose the game for console poking and automated playtests.
if (import.meta.env.DEV) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
}
