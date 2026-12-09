import Phaser from "phaser";
import { BackyardScene } from "./scenes/BackyardScene";
import { BasementScene } from "./scenes/BasementScene";
import { BathroomScene } from "./scenes/BathroomScene";
import { BattleScene } from "./scenes/BattleScene";
import { BootScene } from "./scenes/BootScene";
import { DaveGarageScene } from "./scenes/DaveGarageScene";
import { DevMenuScene } from "./scenes/DevMenuScene";
import { FrontYardScene } from "./scenes/FrontYardScene";
import { GarageScene } from "./scenes/GarageScene";
import { HDCutScene } from "./scenes/HDCutScene";
import { HardwareStoreScene } from "./scenes/HardwareStoreScene";
import { NameEntryScene } from "./scenes/NameEntryScene";
import { NeighborhoodScene } from "./scenes/NeighborhoodScene";
import { RoofScene } from "./scenes/RoofScene";
import { MechanicalRoomScene } from "./scenes/MechanicalRoomScene";
import { ArchiveScene } from "./scenes/ArchiveScene";
import { StoryIntroScene } from "./scenes/StoryIntroScene";
import { TileRoomScene } from "./scenes/TileRoomScene";
import { TitleScene } from "./scenes/TitleScene";
import { TunnelScene } from "./scenes/TunnelScene";
import { installDevCode } from "./game/devCode";
import { installGlobalErrorLogging, logger } from "./game/logger";
import "./styles.css";
import { SCREEN, cssZoomFor } from "./game/screen";
import { installTouchPad } from "./game/touchPad";

installGlobalErrorLogging();
if (SCREEN.touch) installTouchPad(document.getElementById("shell")!);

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
    // Size comes from the display (src/game/screen.ts). Zoom is set by installScaler.
    mode: Phaser.Scale.NONE,
    width: SCREEN.w,
    height: SCREEN.h,
    zoom: currentZoom(),
  },
  scene: [BootScene, TitleScene, NameEntryScene, StoryIntroScene, NeighborhoodScene, BasementScene, GarageScene, TileRoomScene, HDCutScene, HardwareStoreScene, BathroomScene, BackyardScene, TunnelScene, FrontYardScene, DaveGarageScene, RoofScene, MechanicalRoomScene, ArchiveScene, BattleScene, DevMenuScene],
};

logger.info("starting game", { width: SCREEN.w, height: SCREEN.h, touch: SCREEN.touch, zoom: currentZoom() });
const game = new Phaser.Game(config);
installScaler(game);

/** Body classes drive the CSS layout: touch or not, portrait or landscape. */
function applyLayoutClasses(): void {
  const landscape = window.innerWidth > window.innerHeight;
  document.body.classList.toggle("touch", SCREEN.touch);
  document.body.classList.toggle("landscape", landscape);
  document.body.classList.toggle("portrait", !landscape);
}

function currentZoom(): number {
  applyLayoutClasses();
  // #game is already sized by CSS to the space left after the controls and safe areas.
  const host = document.getElementById("game");
  const w = host?.clientWidth || window.innerWidth;
  const h = host?.clientHeight || window.innerHeight;
  return cssZoomFor(SCREEN.w, SCREEN.h, w, h, window.devicePixelRatio || 1, false);
}

/** Keep the largest whole-pixel zoom when the window resizes or the phone rotates. */
function installScaler(target: Phaser.Game): void {
  let pending = 0;
  const refit = () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => target.scale.setZoom(currentZoom()));
  };
  window.addEventListener("resize", refit);
  window.addEventListener("orientationchange", refit);
  window.visualViewport?.addEventListener("resize", refit);
}

// Secret code (Konami on a keyboard, swipes + taps on a phone) opens the dev menu.
installDevCode(game, () => DevMenuScene.open(game));

// Dev builds expose the game for console poking and automated playtests.
if (import.meta.env.DEV) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
}
