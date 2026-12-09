import Phaser from "phaser";
import { items } from "./content";
import { getUnlockedDadSkills } from "./dadSkills";
import {
  attackWith, carriedGear, defenseWith, describeGear, equipGear, isEquipped, shedGear, stashSpareGear,
} from "./gear";
import { getUsableItems, useConsumable } from "./itemUse";
import { getQuest, getQuestStepLabel } from "./quests";
import { saveGameState } from "./session";
import { statusLabel } from "./status";
import type { GameState } from "./state";
import { KEY, SCREEN } from "./screen";
import { addPixelText, setPixelText } from "./uiText";

type MenuOption = "Save" | "Quests" | "Items" | "Equip" | "Character";

const options: MenuOption[] = ["Save", "Quests", "Items", "Equip", "Character"];

/** Line height of 6 px pixel text, in game pixels. */
const LINE_H = 7;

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
  private saveMessage = `PRESS ${KEY.confirm} TO SAVE`;
  /** Set while picking a consumable on the Items page; index into getUsableItems(). */
  private itemCursor?: number;
  private itemMessage = "";
  /** Set while picking gear: on the Equip page (carried gear) or at the Shed. */
  private gearCursor?: number;
  private gearSource: "carried" | "shed" = "carried";
  private gearMessage = "";
  /** Resolves the open Shed when Dad closes it. */
  private resolveShed?: () => void;
  private readonly detailTop: number;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly getState: () => GameState,
  ) {
    this.cursors = scene.input.keyboard!.createCursorKeys();
    this.menuKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.escapeKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.confirmKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    // Portrait: one tall window. Options on top, details under them.
    const { w, h } = SCREEN;
    this.box = scene.add.rectangle(4, 4, w - 8, h - 8, 0x050505, 0.97)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0xf8fafc)
      .setDepth(100)
      .setScrollFactor(0)
      .setVisible(false);
    this.title = addPixelText(scene, Math.floor(w / 2), 10, "Command", 8)
      .setOrigin(0.5, 0)
      .setTint(0xfacc15)
      .setDepth(101)
      .setScrollFactor(0)
      .setVisible(false);
    this.optionText = addPixelText(scene, 12, 24, "", 7)
      .setDepth(101)
      .setScrollFactor(0)
      .setVisible(false);
    this.detailTop = 24 + options.length * LINE_H + 8;
    this.detailText = addPixelText(scene, 12, this.detailTop, "", 6)
      .setMaxWidth(w - 24)
      .setDepth(101)
      .setScrollFactor(0)
      .setVisible(false);

    this.menuHint = addPixelText(scene, w - 4, h - 2, `${KEY.menu}=MENU`, 6)
      .setOrigin(1, 1)
      .setTint(0x64748b)
      .setAlpha(0.7)
      .setDepth(50)
      .setScrollFactor(0)
      .setVisible(!SCREEN.touch); // the on-screen MENU button says it already
  }

  isOpen(): boolean {
    return this.visible;
  }

  /**
   * Opens the Shed: spare gear Dad carries goes in, and he can put on anything
   * stored there. Resolves when he closes it.
   */
  openShed(): Promise<void> {
    const state = this.getState();
    stashSpareGear(state);
    saveGameState(state);
    this.gearSource = "shed";
    this.gearCursor = 0;
    this.gearMessage = "";
    return new Promise((resolve) => {
      this.resolveShed = resolve;
      this.setVisible(true);
    });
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

    if (this.gearCursor !== undefined) {
      this.updateGearPicker();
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
    this.menuHint.setVisible(!visible && !SCREEN.touch);

    if (visible) {
      this.render();
    } else {
      this.itemCursor = undefined;
      this.itemMessage = "";
      this.gearCursor = undefined;
      this.gearMessage = "";
      this.gearSource = "carried";
      const resolve = this.resolveShed;
      this.resolveShed = undefined;
      resolve?.();
    }
  }

  private get inShed(): boolean {
    return this.resolveShed !== undefined;
  }

  private gearList() {
    const state = this.getState();
    return this.gearSource === "shed" ? shedGear(state) : carriedGear(state);
  }

  private updateGearPicker(): void {
    const list = this.gearList();

    if (Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      if (this.inShed) {
        this.setVisible(false);
      } else {
        this.gearCursor = undefined;
        this.gearMessage = "";
        this.render();
      }
      return;
    }

    if (list.length === 0) {
      if (Phaser.Input.Keyboard.JustDown(this.confirmKey) && this.inShed) this.setVisible(false);
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) {
      this.gearCursor = Phaser.Math.Wrap(this.gearCursor! - 1, 0, list.length);
      this.gearMessage = "";
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) {
      this.gearCursor = Phaser.Math.Wrap(this.gearCursor! + 1, 0, list.length);
      this.gearMessage = "";
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.confirmKey)) {
      const state = this.getState();
      const item = list[Math.min(this.gearCursor!, list.length - 1)];
      const { weaponId, armorId } = state.player.equipment;
      const offId = item.kind === "weapon" ? weaponId : armorId;
      const offName = items.find((candidate) => candidate.id === offId)?.name ?? offId;
      if (isEquipped(state, item.id)) {
        this.gearMessage = "ALREADY ON.";
      } else if (equipGear(state, item.id, this.gearSource === "shed")) {
        saveGameState(state);
        this.gearMessage = this.gearSource === "shed"
          ? `DAD PUTS ON ${item.name}. ${offId === "two-hands" ? "" : `${offName} GOES IN THE SHED.`}`.trim()
          : `DAD PUTS ON ${item.name}.`;
        // The Shed list shrinks or reorders after a swap; keep the cursor on the list.
        const after = this.gearList();
        const index = after.findIndex((candidate) => candidate.id === item.id);
        this.gearCursor = index >= 0 ? index : Math.min(this.gearCursor!, Math.max(0, after.length - 1));
      }
      this.render();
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
    if (options[this.selectedIndex] === "Equip") {
      this.gearSource = "carried";
      this.gearCursor = 0;
      this.gearMessage = "";
      this.render();
      return;
    }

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
    const shed = this.inShed;
    this.title.setText(shed ? "THE SHED" : "COMMAND");
    this.optionText.setVisible(this.visible && !shed);
    this.detailText.setY(shed ? 24 : this.detailTop);
    setPixelText(
      this.optionText,
      options
        .map((option, index) => `${index === this.selectedIndex ? ">" : " "}${option}`)
        .join("\n"),
    );
    setPixelText(this.detailText, shed || this.gearCursor !== undefined
      ? this.getGearText()
      : this.getDetailText(options[this.selectedIndex]));
  }

  /** The Equip page picker, or the Shed. */
  private getGearText(): string {
    const state = this.getState();
    const { weaponId, armorId } = state.player.equipment;
    const list = this.gearList();
    const shed = this.gearSource === "shed";
    const head = `ATK ${attackWith(state, weaponId)}  DEF ${defenseWith(state, armorId)}`;
    const on = `ON: ${items.find((item) => item.id === weaponId)?.name ?? "NONE"}\n    ${items.find((item) => item.id === armorId)?.name ?? "NONE"}`;
    const footer = this.gearMessage
      || (shed ? `${KEY.confirm}=PUT ON  ${KEY.cancel}=LEAVE` : `${KEY.confirm}=EQUIP  ${KEY.cancel}=BACK`);

    if (list.length === 0) {
      return `${head}\n${on}\n\nNOTHING STORED. JUST A LAWN CHAIR AND A GAS CAN.\n\n${KEY.cancel}=LEAVE`;
    }

    const cursor = Math.min(this.gearCursor ?? 0, list.length - 1);
    // Rows with a header above each group; the cursor only lands on items.
    const maxChars = Math.max(8, Math.floor((SCREEN.w - 24) / 6) - 3);
    const rows: { text: string; index?: number }[] = [];
    let kind = "";
    list.forEach((item, index) => {
      if (item.kind !== kind) {
        kind = item.kind;
        rows.push({ text: kind === "weapon" ? "-WEAPONS-" : "-ARMOR-" });
      }
      const name = item.name.length > maxChars ? `${item.name.slice(0, maxChars - 1).trimEnd()}.` : item.name;
      const mark = index === cursor ? ">" : " ";
      rows.push({ text: `${mark}${isEquipped(state, item.id) ? "E " : "  "}${name}`, index });
    });

    // Scroll so the cursor row stays visible. Leave room for the details.
    const top = shed ? 24 : this.detailTop;
    const visible = Math.max(4, Math.floor((SCREEN.h - top - 8) / LINE_H) - 13);
    const cursorRow = rows.findIndex((row) => row.index === cursor);
    const first = Phaser.Math.Clamp(cursorRow - visible + 2, 0, Math.max(0, rows.length - visible));
    const shown = rows.slice(first, first + visible).map((row) => row.text);
    if (first > 0) shown[0] = `^ ${shown[0].trim()}`;
    if (first + visible < rows.length) shown[shown.length - 1] = `v ${shown[shown.length - 1].trim()}`;

    const selected = list[cursor];
    return `${head}\n${on}\n\n${shown.join("\n")}\n\n${describeGear(state, selected.id)}\n\n${footer}`;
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
      const footer = this.itemMessage || `${KEY.confirm}=USE  ${KEY.cancel}=BACK`;
      return `USE ITEM\nHP ${state.player.hp}/${state.player.maxHp}  DP ${state.player.dadPoints}/${state.player.maxDadPoints}\n\n${usable}\n\n${footer}`;
    }

    if (option === "Items") {
      const hasUsable = getUsableItems(state).length > 0;
      // Names with counts. Descriptions do not fit a portrait window.
      const counts = new Map<string, number>();
      const { weaponId, armorId } = state.player.equipment;
      for (const itemId of state.player.inventory) {
        if (itemId === weaponId || itemId === armorId) continue;
        counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
      }
      const inventory = counts.size === 0
        ? "EMPTY"
        : [...counts]
          .map(([itemId, count]) => {
            const item = items.find((candidate) => candidate.id === itemId);
            return `${item?.name ?? itemId}${count > 1 ? ` x${count}` : ""}`;
          })
          .join("\n");
      const weapon = items.find((item) => item.id === state.player.equipment.weaponId);
      const armor  = items.find((item) => item.id === state.player.equipment.armorId);
      const useHint = this.itemMessage || (hasUsable ? `${KEY.confirm}=USE AN ITEM` : "");
      return `EQUIPPED:\nWPN: ${weapon?.name ?? "NONE"}\nARM: ${armor?.name ?? "NONE"}\n\nBAG:\n${inventory}${useHint ? `\n\n${useHint}` : ""}`;
    }

    if (option === "Equip") {
      const { weaponId, armorId } = state.player.equipment;
      const weapon = items.find((item) => item.id === weaponId);
      const armor = items.find((item) => item.id === armorId);
      return `WPN: ${weapon?.name ?? "NONE"}\nARM: ${armor?.name ?? "NONE"}\n\nATK ${attackWith(state, weaponId)}  DEF ${defenseWith(state, armorId)}\n\n${KEY.confirm}=CHANGE GEAR\n\nSPARE GEAR GOES TO THE SHED WHEN DAD GETS HOME.`;
    }

    const player = state.player;
    const armor = items.find((item) => item.id === player.equipment.armorId);
    const weapon = items.find((item) => item.id === player.equipment.weaponId);
    const totalDefense = player.defense + (armor?.defense ?? 0);
    const skills = getUnlockedDadSkills(player.level, state).map((skill) => `${skill.name} ${skill.cost}DP`).join("\n");
    const status = statusLabel(state);
    return `${player.name || "DAD"}${status ? `  [${status}]` : ""}\nLV ${player.level}\nHP ${player.hp}/${player.maxHp}\nDP ${player.dadPoints}/${player.maxDadPoints}\nSTR ${player.strength}\nATK ${player.strength + (weapon?.power ?? 0)} (${player.strength}+${weapon?.power ?? 0})\nAGI ${player.agility}\nDEF ${totalDefense} (${player.defense}+${armor?.defense ?? 0})\nLOVE ${player.cash}\nXP ${player.xp}\n\nDAD SKILLS:\n${skills}`;
  }
}
