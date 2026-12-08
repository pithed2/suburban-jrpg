/**
 * Title screen: CONTINUE the saved game or start a NEW GAME.
 *
 * The game autosaves to this browser (src/game/session.ts). CONTINUE puts Dad
 * back in the room he was last in, at the door he came in by. NEW GAME asks
 * first when there is a save, because there is only one slot.
 */
import Phaser from "phaser";
import { allowDevCode } from "../game/devCode";
import { installDevShortcuts } from "../game/devShortcuts";
import { music } from "../game/music/MusicDirector";
import { getQuest } from "../game/quests";
import { KEY, SCREEN } from "../game/screen";
import { clearSavedGameState, getGameState, hasSavedGame } from "../game/session";
import type { GameState } from "../game/state";
import { addPixelText, setPixelText } from "../game/uiText";

type Mode = "menu" | "confirm";

export class TitleScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private confirmKeys: Phaser.Input.Keyboard.Key[] = [];
  private cancelKey!: Phaser.Input.Keyboard.Key;
  private menuText!: Phaser.GameObjects.BitmapText;
  private noteText!: Phaser.GameObjects.BitmapText;
  private promptText!: Phaser.GameObjects.BitmapText;
  private options: string[] = [];
  private selected = 0;
  private mode: Mode = "menu";

  constructor() {
    super("TitleScene");
  }

  create(): void {
    installDevShortcuts(this);
    allowDevCode(this);
    music.attach(this);
    music.stop();

    this.mode = "menu";
    this.selected = 0;
    this.cursors = this.input.keyboard!.createCursorKeys();
    const keys = Phaser.Input.Keyboard.KeyCodes;
    this.confirmKeys = [keys.SPACE, keys.ENTER].map((code) => this.input.keyboard!.addKey(code));
    this.cancelKey = this.input.keyboard!.addKey(keys.ESC);

    const { w, h } = SCREEN;
    const cx = Math.floor(w / 2);
    this.add.rectangle(0, 0, w, h, 0x050505).setOrigin(0, 0);

    const top = Math.max(16, Math.floor(h * 0.12));
    addPixelText(this, cx, top, "THE IN-LAWS", 12).setOrigin(0.5, 0).setTint(0xfacc15);
    addPixelText(this, cx, top + 16, "ARE COMING", 12).setOrigin(0.5, 0).setTint(0xfacc15);
    addPixelText(this, cx, top + 36, "A SUBURBAN DAD RPG", 6).setOrigin(0.5, 0).setTint(0x93c5fd);

    const saved = hasSavedGame() ? getGameState() : undefined;
    this.options = saved ? ["CONTINUE", "NEW GAME"] : ["NEW GAME"];

    let boxBottom = top + 56;
    if (saved) {
      const lines = saveSummary(saved);
      const boxW = w - 16;
      const boxH = lines.length * 10 + 10;
      const boxTop = top + 56;
      this.add.rectangle(cx, boxTop + boxH / 2, boxW, boxH, 0x050505, 1).setStrokeStyle(2, 0xf8fafc);
      addPixelText(this, 14, boxTop + 6, lines.join("\n"), 6).setTint(0xf8fafc).setLineSpacing(4);
      boxBottom = boxTop + boxH;
    }

    this.menuText = addPixelText(this, cx, boxBottom + 16, "", 8).setLineSpacing(6);
    this.noteText = addPixelText(this, cx, boxBottom + 16, "", 6)
      .setOrigin(0.5, 0).setTint(0xfca5a5).setMaxWidth(w - 16).setCenterAlign();
    this.promptText = addPixelText(this, cx, h - 30, `${KEY.move} SELECT  ${KEY.confirm}=OK`, 6)
      .setOrigin(0.5, 0).setTint(0x93c5fd);
    addPixelText(this, cx, h - 18, "SAVES AUTOMATICALLY IN THIS BROWSER", 6)
      .setOrigin(0.5, 0).setTint(0x64748b).setMaxWidth(w - 8).setCenterAlign();

    this.render();
  }

  update(): void {
    this.promptText.setAlpha(this.time.now % 900 < 650 ? 1 : 0.35);
    const just = Phaser.Input.Keyboard.JustDown;

    if (just(this.cursors.up) || just(this.cursors.down)) {
      const step = just(this.cursors.up) ? -1 : 1;
      this.selected = Phaser.Math.Wrap(this.selected + step, 0, this.currentOptions().length);
      this.render();
    }

    if (this.mode === "confirm" && just(this.cancelKey)) {
      this.showMenu();
      return;
    }

    if (this.confirmKeys.some((key) => just(key))) this.activate();
  }

  private currentOptions(): string[] {
    return this.mode === "confirm" ? ["NO", "YES, START OVER"] : this.options;
  }

  private activate(): void {
    const choice = this.currentOptions()[this.selected];
    if (choice === "CONTINUE") {
      const next = continueTarget(getGameState(), (key) => Boolean(this.scene.manager.keys[key]));
      this.scene.start(next.scene, next.spawn ? { spawn: next.spawn } : undefined);
    } else if (choice === "NEW GAME") {
      if (this.options.includes("CONTINUE")) {
        this.mode = "confirm";
        this.selected = 0;
        this.render();
      } else {
        this.startNewGame();
      }
    } else if (choice === "NO") {
      this.showMenu();
    } else if (choice === "YES, START OVER") {
      this.startNewGame();
    }
  }

  private showMenu(): void {
    this.mode = "menu";
    this.selected = this.options.indexOf("NEW GAME");
    this.render();
  }

  private startNewGame(): void {
    clearSavedGameState();
    this.scene.start("NameEntryScene");
  }

  private render(): void {
    const confirming = this.mode === "confirm";
    const name = getGameState().player.name;
    setPixelText(this.noteText, confirming ? `ERASE ${name}'S SAVE?\nTHERE IS ONLY ONE SLOT.` : "");
    this.menuText.setY(this.noteText.y + (confirming ? 26 : 0));
    const options = this.currentOptions();
    setPixelText(this.menuText, options.map((option, i) => `${i === this.selected ? ">" : " "}${option}`).join("\n"));
    this.menuText.setX(Math.floor((SCREEN.w - this.menuText.width) / 2));
  }
}

function saveSummary(state: GameState): string[] {
  const { player, quest } = state;
  let questTitle = "";
  let countdown = "";
  try {
    const def = getQuest(quest.questId) as { title?: string; countdownLabel?: string };
    questTitle = (def.title ?? "").toUpperCase();
    countdown = def.countdownLabel ?? "";
  } catch {
    // A quest this build does not know (an old or newer save): leave it out.
  }
  return [
    `${player.name}  LV ${player.level}`,
    `HP ${player.hp}/${player.maxHp}  LOVE ${player.cash}`,
    ...(questTitle ? [questTitle] : []),
    ...(countdown ? [countdown] : []),
  ];
}

/**
 * Where CONTINUE goes: the intro if Dad never finished it, else the room he
 * was last in. Saves from before rooms were saved start in the house.
 */
export function continueTarget(state: GameState, sceneExists: (key: string) => boolean): { scene: string; spawn?: string } {
  const pastIntro = state.flags.talkedToWife
    || state.quest.completedStepIds.includes("talk-to-wife")
    || state.completedQuestIds.length > 0;
  if (!pastIntro) return { scene: "StoryIntroScene" };
  const location = state.location;
  if (location && sceneExists(location.scene)) return location;
  return { scene: "NeighborhoodScene" };
}
