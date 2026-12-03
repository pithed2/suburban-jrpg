/**
 * Dev menu. Opens over the paused game when the secret code is entered (see
 * src/game/devCode.ts). Keyboard: Up/Down pick a row, Left/Right pick a quest,
 * Space or Enter (pad A) does it, Esc (pad B) closes. Touch: tap a row or a
 * quest number. Sized for the narrow portrait screen (144 px wide and up).
 * Jump and clear save ask for a second press.
 */
import Phaser from "phaser";
import { items } from "../game/content";
import { jumpableQuestNumbers } from "../game/devJump";
import { applyExperienceAndLevelUps, getNextLevelXp } from "../game/dragonWarriorMath";
import { quests } from "../game/quests";
import { KEY } from "../game/screen";
import { clearSavedGameState, getGameState, jumpToQuestGameState, saveGameState } from "../game/session";
import { addPixelText, setPixelText } from "../game/uiText";

interface DevRow {
  label: () => string;
  run: () => void;
  /** Ask for a second press first. */
  confirm?: boolean;
}

const ROW_H = 12;
const TOP = 20;
/** Row 0 (jump) has the quest numbers on the line under it. */
const rowY = (index: number) => TOP + index * ROW_H + (index > 0 ? ROW_H : 0);
const CASH_STEP = 200;

export class DevMenuScene extends Phaser.Scene {
  private paused: string[] = [];
  private rows: DevRow[] = [];
  private rowTexts: Phaser.GameObjects.BitmapText[] = [];
  private questTexts: Phaser.GameObjects.BitmapText[] = [];
  private status!: Phaser.GameObjects.BitmapText;
  private cursor!: Phaser.GameObjects.BitmapText;
  private selected = 0;
  private questPick = 0;
  /** Row index waiting for a second press. */
  private armed?: number;

  constructor() {
    super("DevMenuScene");
  }

  /** Pauses whatever is running and opens the menu on top. */
  static open(game: Phaser.Game): void {
    if (game.scene.isActive("DevMenuScene")) return;
    const paused = game.scene.getScenes(true).map((scene) => scene.scene.key);
    paused.forEach((key) => game.scene.pause(key));
    game.scene.start("DevMenuScene", { paused });
  }

  init(data: { paused?: string[] }): void {
    this.paused = data.paused ?? [];
    this.selected = 0;
    this.armed = undefined;
    const current = jumpableQuestNumbers().indexOf(quests.findIndex((quest) => quest.id === getGameState().quest.questId) + 1);
    this.questPick = Math.max(0, current);
  }

  create(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    const state = () => getGameState();
    const jumpable = jumpableQuestNumbers();

    this.rows = [
      {
        label: () => "JUMP TO QUEST",
        confirm: true,
        run: () => this.jump(jumpable[this.questPick]),
      },
      {
        label: () => `RANDOM FIGHTS: ${state().flags.devRandomEncountersDisabled ? "OFF" : "ON"}`,
        run: () => {
          state().flags.devRandomEncountersDisabled = !state().flags.devRandomEncountersDisabled;
          this.say(`RANDOM FIGHTS ${state().flags.devRandomEncountersDisabled ? "OFF" : "ON"}.`);
        },
      },
      {
        label: () => "FULL HEAL",
        run: () => {
          state().player.hp = state().player.maxHp;
          state().player.dadPoints = state().player.maxDadPoints;
          this.say("HEALED.");
        },
      },
      {
        label: () => `LEVEL UP (LV ${state().player.level})`,
        run: () => {
          const next = getNextLevelXp(state().player.level);
          if (next === undefined) {
            this.say("ALREADY AT THE LEVEL CAP.");
            return;
          }
          applyExperienceAndLevelUps(state(), next - state().player.xp);
          this.say(`NOW LV ${state().player.level}. HP AND DP FULL.`);
        },
      },
      {
        label: () => `+${CASH_STEP} LOVE (${state().player.cash})`,
        run: () => {
          state().player.cash += CASH_STEP;
          this.say(`+${CASH_STEP} LOVE POINTS.`);
        },
      },
      {
        label: () => "3 OF EACH ITEM",
        run: () => {
          items.filter((item) => item.kind === "consumable")
            .forEach((item) => state().player.inventory.push(item.id, item.id, item.id));
          this.say("BAG STOCKED.");
        },
      },
      {
        label: () => "CLEAR SAVE",
        confirm: true,
        run: () => {
          clearSavedGameState();
          this.leaveTo("NameEntryScene");
        },
      },
      { label: () => "CLOSE", run: () => this.close() },
    ];

    this.add.rectangle(width / 2, height / 2, width, height, 0x020617, 1)
      .setStrokeStyle(2, 0x22d3ee)
      .setInteractive(); // swallow taps between rows
    addPixelText(this, width / 2, 6, "DEV MENU", 6).setOrigin(0.5, 0).setTint(0x22d3ee);

    this.cursor = addPixelText(this, 6, TOP, ">", 6).setTint(0xfacc15);
    this.rowTexts = this.rows.map((row, index) => {
      const y = rowY(index);
      const text = addPixelText(this, 14, y, row.label(), 6);
      // Full-width hit area so a thumb does not have to land on the letters.
      this.add.zone(0, y - 3, width, ROW_H).setOrigin(0, 0).setInteractive()
        .on("pointerup", () => (index === 0 ? this.select(0) : this.press(index)));
      return text;
    });

    // Quest buttons sit on their own line under the jump row.
    this.questTexts = jumpable.map((questNumber, pick) => {
      const x = 20 + pick * 14;
      const y = TOP + ROW_H;
      const text = addPixelText(this, x, y, String(questNumber), 6);
      this.add.zone(x - 4, y - 3, 14, ROW_H).setOrigin(0, 0).setInteractive()
        .on("pointerup", () => {
          this.questPick = pick;
          this.press(0);
        });
      return text;
    });

    this.status = addPixelText(this, 6, rowY(this.rows.length) + 6, "", 6).setTint(0x94a3b8).setMaxWidth(width - 12);
    addPixelText(this, 6, height - 10, `${KEY.confirm}=GO ${KEY.cancel}=CLOSE`, 6).setTint(0x475569);

    this.input.keyboard?.on("keydown", this.handleKey, this);
    this.render();
  }

  private handleKey(event: KeyboardEvent): void {
    if (event.repeat) return;
    switch (event.code) {
      case "ArrowUp": this.select(Phaser.Math.Wrap(this.selected - 1, 0, this.rows.length)); break;
      case "ArrowDown": this.select(Phaser.Math.Wrap(this.selected + 1, 0, this.rows.length)); break;
      case "ArrowLeft":
      case "ArrowRight":
        if (this.selected === 0 && this.questTexts.length > 0) {
          this.questPick = Phaser.Math.Wrap(this.questPick + (event.code === "ArrowLeft" ? -1 : 1), 0, this.questTexts.length);
          this.armed = undefined;
          this.render();
        }
        break;
      case "Space":
      case "Enter": this.press(this.selected); break;
      case "Escape": this.close(); break;
      default: return;
    }
    event.preventDefault();
  }

  private select(index: number): void {
    if (index !== this.selected) this.armed = undefined;
    this.selected = index;
    this.render();
  }

  private press(index: number): void {
    const row = this.rows[index];
    if (this.selected !== index) this.armed = undefined;
    this.selected = index;
    if (row.confirm && this.armed !== index) {
      this.armed = index;
      this.say(index === 0 ? `PRESS AGAIN: START QUEST ${this.pickedQuestNumber()}. REPLACES THE SAVE.` : "PRESS AGAIN TO WIPE THE SAVE.");
      this.render();
      return;
    }
    this.armed = undefined;
    row.run();
    if (this.scene.isActive()) {
      saveGameState();
      this.render();
    }
  }

  private pickedQuestNumber(): number {
    return jumpableQuestNumbers()[this.questPick];
  }

  private jump(questNumber: number | undefined): void {
    if (questNumber === undefined || !jumpToQuestGameState(questNumber)) {
      this.say("NO QUEST TO JUMP TO.");
      return;
    }
    this.leaveTo("NeighborhoodScene");
  }

  private say(message: string): void {
    setPixelText(this.status, message);
  }

  private render(): void {
    this.rowTexts.forEach((text, index) => {
      setPixelText(text, this.rows[index].label());
      text.setTint(index === this.armed ? 0xf87171 : index === this.selected ? 0xfacc15 : 0xf8fafc);
    });
    this.questTexts.forEach((text, pick) => {
      text.setTint(pick === this.questPick ? (this.armed === 0 ? 0xf87171 : 0x22d3ee) : 0x64748b);
    });
    this.cursor.setY(rowY(this.selected));
    if (this.selected === 0 && this.armed !== 0) {
      const quest = quests[this.pickedQuestNumber() - 1];
      if (quest) this.say(`Q${this.pickedQuestNumber()}: ${quest.title}`);
    }
  }

  private close(): void {
    this.paused.forEach((key) => this.scene.resume(key));
    this.scene.stop();
  }

  /** Ends every paused scene and starts `key` fresh. */
  private leaveTo(key: string): void {
    this.paused.forEach((paused) => this.scene.stop(paused));
    this.scene.start(key);
  }
}
