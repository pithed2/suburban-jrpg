import Phaser from "phaser";
import { getItem, items } from "./content";
import { getUnlockedDadSkills } from "./dadSkills";
import { getQuest, getQuestStepLabel } from "./quests";
import { usableItemIds, useConsumable } from "./itemUse";
import { saveGameState } from "./session";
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
  /** Field item list: null when closed, else the cursor row (last row = BACK). */
  private itemCursor: number | null = null;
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

    if (this.itemCursor !== null) {
      this.updateItemList();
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

    this.itemCursor = null;
    this.itemMessage = "";

    if (visible) {
      this.render();
    }
  }

  private activate(): void {
    if (options[this.selectedIndex] === "Items") {
      this.itemCursor = 0;
      this.itemMessage = "";
      this.render();
      return;
    }

    if (options[this.selectedIndex] !== "Save") {
      return;
    }

    saveGameState(this.getState());
    this.saveMessage = "SAVED. TRY NOT TO BREAK TIME.";
    this.render();
  }

  // ── Field item use (Items > SPACE) ─────────────────────────────────────────

  private updateItemList(): void {
    const choices = usableItemIds(this.getState());
    const rows = choices.length + 1; // + BACK
    const cursor = Math.min(this.itemCursor ?? 0, rows - 1);

    if (Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      this.closeItemList();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) {
      this.itemCursor = Phaser.Math.Wrap(cursor - 1, 0, rows);
      this.itemMessage = "";
      this.render();
    }
    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) {
      this.itemCursor = Phaser.Math.Wrap(cursor + 1, 0, rows);
      this.itemMessage = "";
      this.render();
    }
    if (!Phaser.Input.Keyboard.JustDown(this.confirmKey)) return;

    const itemId = choices[cursor];
    if (!itemId) {
      this.closeItemList();
      return;
    }
    this.itemMessage = this.useFieldItem(itemId);
    this.itemCursor = Math.min(cursor, usableItemIds(this.getState()).length);
    this.render();
  }

  private useFieldItem(itemId: string): string {
    const state = this.getState();
    const player = state.player;
    const item = getItem(itemId);
    if (item?.restoreDp ? player.dadPoints >= player.maxDadPoints : player.hp >= player.maxHp) {
      return item?.restoreDp ? "DAD POINTS ARE ALREADY FULL." : "HP IS ALREADY FULL.";
    }
    return useConsumable(state, itemId) ?? "NONE LEFT.";
  }

  private closeItemList(): void {
    this.itemCursor = null;
    this.itemMessage = "";
    this.render();
  }

  private itemListText(): string {
    const state = this.getState();
    const choices = usableItemIds(state);
    const cursor = this.itemCursor ?? 0;
    const count = (itemId: string) => state.player.inventory.filter((id) => id === itemId).length;
    const rows = choices.map((itemId, i) => {
      const name = getItem(itemId)?.name ?? itemId;
      const n = count(itemId);
      return `${i === cursor ? ">" : " "}${name}${n > 1 ? ` x${n}` : ""}`;
    });
    rows.push(`${cursor === choices.length ? ">" : " "}BACK`);
    const p = state.player;
    const header = `USE WHICH?   HP ${p.hp}/${p.maxHp}  DP ${p.dadPoints}/${p.maxDadPoints}`;
    const footer = this.itemMessage || (choices.length === 0 ? "NOTHING USABLE IN THE BAG." : "");
    return `${header}\n\n${rows.join("\n")}${footer ? `\n\n${footer}` : ""}`;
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

    if (option === "Items" && this.itemCursor !== null) {
      return this.itemListText();
    }

    if (option === "Items") {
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
      return `EQUIPPED:\nWPN: ${weapon?.name ?? "NONE"}\nARM: ${armor?.name ?? "NONE"}\n\nSPACE: USE AN ITEM\n\nBAG:\n${inventory}`;
    }

    const player = state.player;
    const armor = items.find((item) => item.id === player.equipment.armorId);
    const totalDefense = player.defense + (armor?.defense ?? 0);
    const skills = getUnlockedDadSkills(player.level).map((skill) => skill.name).join(", ");
    return `${player.name || "DAD"}\nLV ${player.level}\nHP ${player.hp}/${player.maxHp}\nDP ${player.dadPoints}/${player.maxDadPoints}\nSTR ${player.strength}\nAGI ${player.agility}\nDEF ${totalDefense} (${player.defense}+${armor?.defense ?? 0} armor)\nLOVE ${player.cash}\nXP ${player.xp}\n\nDAD SKILLS:\n${skills}`;
  }
}
