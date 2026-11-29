import Phaser from "phaser";
import { items } from "./content";
import { getUnlockedDadSkills } from "./dadSkills";
import { getUsableItems, useConsumable } from "./itemUse";
import { getQuest, getQuestStepLabel } from "./quests";
import { saveGameState } from "./session";
import { statusLabel } from "./status";
import type { GameState } from "./state";
import { addPixelText, setPixelText } from "./uiText";

type MenuOption = "Save" | "Quests" | "Items" | "Character";

const options: MenuOption[] = ["Save", "Quests", "Items", "Character"];

export class GameMenu {
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.BitmapText;
  private readonly optionText: Phaser.GameObjects.BitmapText;
  private readonly detailText: Phaser.GameObjects.BitmapText;
  private readonly menuHint: Phaser.GameObjects.BitmapText;
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private readonly menuKey: Phaser.Input.Keyboard.Key;
  private readonly escapeKey: Phaser.Input.Keyboard.Key;
  private readonly confirmKey: Phaser.Input.Keyboard.Key;
  private selectedIndex = 0;
  private visible = false;
  private saveMessage = "PRESS SPACE TO SAVE";
  /** Set while picking a consumable on the Items page; index into getUsableItems(). */
  private itemCursor?: number;
  private itemMessage = "";

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly getState: () => GameState,
  ) {
    this.cursors = scene.input.keyboard!.createCursorKeys();
    this.menuKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.escapeKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.confirmKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.box = scene.add.rectangle(160, 92, 292, 146, 0x050505, 0.97)
      .setStrokeStyle(2, 0xf8fafc)
      .setDepth(100)
      .setScrollFactor(0)
      .setVisible(false);
    this.title = addPixelText(scene, 120, 19, "Command", 8)
      .setTint(0xfacc15)
      .setDepth(101)
      .setScrollFactor(0)
      .setVisible(false);
    this.optionText = addPixelText(scene, 24, 48, "", 7)
      .setDepth(101)
      .setScrollFactor(0)
      .setVisible(false);
    this.detailText = addPixelText(scene, 104, 48, "", 6)
      .setMaxWidth(190)
      .setDepth(101)
      .setScrollFactor(0)
      .setVisible(false);

    this.menuHint = addPixelText(scene, 314, 174, "M=MENU", 6)
      .setOrigin(1, 1)
      .setTint(0x64748b)
      .setAlpha(0.7)
      .setDepth(50)
      .setScrollFactor(0);
  }

  isOpen(): boolean {
    return this.visible;
  }

  update(): void {
    if (Phaser.Input.Keyboard.JustDown(this.menuKey)) {
      this.setVisible(!this.visible);
      return;
    }

    if (!this.visible) {
      return;
    }

    if (this.itemCursor !== undefined) {
      this.updateItemPicker();
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      this.setVisible(false);
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) {
      this.selectedIndex = Phaser.Math.Wrap(this.selectedIndex - 1, 0, options.length);
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) {
      this.selectedIndex = Phaser.Math.Wrap(this.selectedIndex + 1, 0, options.length);
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.confirmKey)) {
      this.activate();
    }
  }

  private setVisible(visible: boolean): void {
    this.visible = visible;
    this.box.setVisible(visible);
    this.title.setVisible(visible);
    this.optionText.setVisible(visible);
    this.detailText.setVisible(visible);
    this.menuHint.setVisible(!visible);

    if (visible) {
      this.render();
    } else {
      this.itemCursor = undefined;
      this.itemMessage = "";
    }
  }

  private updateItemPicker(): void {
    const usable = getUsableItems(this.getState());

    if (Phaser.Input.Keyboard.JustDown(this.escapeKey) || usable.length === 0) {
      this.itemCursor = undefined;
      this.render();
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) {
      this.itemCursor = Phaser.Math.Wrap(this.itemCursor! - 1, 0, usable.length);
      this.itemMessage = "";
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) {
      this.itemCursor = Phaser.Math.Wrap(this.itemCursor! + 1, 0, usable.length);
      this.itemMessage = "";
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.confirmKey)) {
      const state = this.getState();
      const result = useConsumable(state, usable[this.itemCursor!].item.id, false);
      this.itemMessage = result.message.replace("\n", " ");

      if (result.used) {
        saveGameState(state);
        const remaining = getUsableItems(state).length;
        this.itemCursor = remaining === 0 ? undefined : Math.min(this.itemCursor!, remaining - 1);
      }

      this.render();
    }
  }

  private activate(): void {
    if (options[this.selectedIndex] === "Items") {
      if (getUsableItems(this.getState()).length > 0) {
        this.itemCursor = 0;
        this.itemMessage = "";
        this.render();
      }
      return;
    }

    if (options[this.selectedIndex] !== "Save") {
      return;
    }

    saveGameState(this.getState());
    this.saveMessage = "SAVED. TRY NOT TO BREAK TIME.";
    this.render();
  }

  private render(): void {
    setPixelText(
      this.optionText,
      options
        .map((option, index) => `${index === this.selectedIndex ? ">" : " "}${option}`)
        .join("\n"),
    );
    setPixelText(this.detailText, this.getDetailText(options[this.selectedIndex]));
  }

  private getDetailText(option: MenuOption): string {
    const state = this.getState();

    if (option === "Save") {
      return `SAVE GAME\n\n${this.saveMessage}\n\nTHIS BROWSER KEEPS THE HOUSE IN MEMORY.`;
    }

    if (option === "Quests") {
      const quest = getQuest(state.quest.questId);
      const active = getQuestStepLabel(state.quest.questId, state.quest.activeStepId);
      const completed = state.quest.completedStepIds.length === 0
        ? "NONE"
        : state.quest.completedStepIds
          .map((stepId) => getQuestStepLabel(state.quest.questId, stepId))
          .join("\n");
      return `${quest.title}\nACTIVE: ${active}\n\nDONE:\n${completed}`;
    }

    if (option === "Items" && this.itemCursor !== undefined) {
      const usable = getUsableItems(state)
        .map(({ item, count }, index) =>
          `${index === this.itemCursor ? ">" : " "}${item.name}${count > 1 ? ` x${count}` : ""}`)
        .join("\n");
      const footer = this.itemMessage || "SPACE=USE  ESC=BACK";
      return `USE ITEM\nHP ${state.player.hp}/${state.player.maxHp}  DP ${state.player.dadPoints}/${state.player.maxDadPoints}\n\n${usable}\n\n${footer}`;
    }

    if (option === "Items") {
      const hasUsable = getUsableItems(state).length > 0;
      const inventory = state.player.inventory.length === 0
        ? "EMPTY"
        : state.player.inventory
          .map((itemId) => {
            const item = items.find((candidate) => candidate.id === itemId);
            return item ? `${item.name}: ${item.description}` : itemId;
          })
          .join("\n");
      const weapon = items.find((item) => item.id === state.player.equipment.weaponId);
      const armor  = items.find((item) => item.id === state.player.equipment.armorId);
      const useHint = this.itemMessage || (hasUsable ? "SPACE=USE AN ITEM" : "");
      return `EQUIPPED:\nWPN: ${weapon?.name ?? "NONE"}\nARM: ${armor?.name ?? "NONE"}\n\nBAG:\n${inventory}${useHint ? `\n\n${useHint}` : ""}`;
    }

    const player = state.player;
    const armor = items.find((item) => item.id === player.equipment.armorId);
    const totalDefense = player.defense + (armor?.defense ?? 0);
    const skills = getUnlockedDadSkills(player.level).map((skill) => `${skill.name} ${skill.cost}DP`).join(", ");
    const status = statusLabel(state);
    return `${player.name || "DAD"}${status ? `  [${status}]` : ""}\nLV ${player.level}\nHP ${player.hp}/${player.maxHp}\nDP ${player.dadPoints}/${player.maxDadPoints}\nSTR ${player.strength}\nAGI ${player.agility}\nDEF ${totalDefense} (${player.defense}+${armor?.defense ?? 0} armor)\nLOVE ${player.cash}\nXP ${player.xp}\n\nDAD SKILLS:\n${skills}`;
  }
}
