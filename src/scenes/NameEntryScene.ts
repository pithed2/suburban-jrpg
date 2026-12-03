import Phaser from "phaser";
import { music } from "../game/music/MusicDirector";
import { allowDevCode } from "../game/devCode";
import { installDevShortcuts } from "../game/devShortcuts";
import { getGameState, saveGameState } from "../game/session";
import { KEY, SCREEN } from "../game/screen";
import { addPixelText, setPixelText } from "../game/uiText";

type NameEntryItem = string | "BACK" | "END";

const maxNameLength = 10;
const letters: NameEntryItem[] = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ-'."] // a keyboard can still type a space;
const CELL_W = 18; // ">A " = 3 chars of 6 px
const columns = Math.max(5, Math.floor((SCREEN.w - 16) / CELL_W));
const grid: NameEntryItem[][] = [];
for (let i = 0; i < letters.length; i += columns) grid.push(letters.slice(i, i + columns));
grid.push(["BACK", "END"]);

export class NameEntryScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private confirmKey!: Phaser.Input.Keyboard.Key;
  private enterKey!: Phaser.Input.Keyboard.Key;
  private backspaceKey!: Phaser.Input.Keyboard.Key;
  private eraseKey!: Phaser.Input.Keyboard.Key;
  private nameText!: Phaser.GameObjects.BitmapText;
  private cells: Phaser.GameObjects.BitmapText[][] = [];
  private cursorText!: Phaser.GameObjects.BitmapText;
  private promptText!: Phaser.GameObjects.BitmapText;
  private selectedRow = 0;
  private selectedColumn = 0;
  private name = "";

  constructor() {
    super("NameEntryScene");
  }

  create(): void {
    installDevShortcuts(this);
    allowDevCode(this);
    music.attach(this);
    music.stop();

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.confirmKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.backspaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.BACKSPACE);
    this.eraseKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    const { w, h } = SCREEN;
    const cx = Math.floor(w / 2);
    this.add.rectangle(0, 0, w, h, 0x050505).setOrigin(0, 0);
    addPixelText(this, cx, 12, "THE IN-LAWS ARE COMING", 6)
      .setOrigin(0.5, 0)
      .setTint(0xfacc15);
    addPixelText(this, cx, 26, "ENTER THE DAD'S NAME", 6)
      .setOrigin(0.5, 0)
      .setTint(0x93c5fd);

    this.add.rectangle(cx, 56, 96, 32, 0x050505, 1)
      .setStrokeStyle(2, 0xf8fafc);
    addPixelText(this, cx, 44, "DAD NAME", 6)
      .setOrigin(0.5, 0)
      .setTint(0xf8fafc);
    this.nameText = addPixelText(this, cx - maxNameLength * 3, 56, "", 8).setTint(0xfacc15);

    const rowH = 14;
    const gridW = columns * CELL_W + 12;
    const gridTop = 84;
    const gridH = grid.length * rowH + 10;
    this.add.rectangle(cx, gridTop + gridH / 2, gridW, gridH, 0x050505, 1)
      .setStrokeStyle(2, 0xf8fafc);
    // One text object per cell: the font is proportional, so a single text block
    // would not line up in columns.
    const gridLeft = cx - gridW / 2 + 6;
    this.cells = grid.map((row, r) =>
      row.map((item, c) => {
        const x = gridLeft + (item.length > 1 ? c * CELL_W * 3 : c * CELL_W) + 6;
        return addPixelText(this, x, gridTop + 7 + r * rowH, item, 8);
      }));
    this.cursorText = addPixelText(this, 0, 0, ">", 8).setTint(0xfacc15);
    this.promptText = addPixelText(this, cx, Math.min(h - 14, gridTop + gridH + 16), `${KEY.move} SELECT  ${KEY.confirm}=OK`, 6)
      .setOrigin(0.5, 0)
      .setTint(0x93c5fd);
    addPixelText(this, cx, Math.min(h - 6, gridTop + gridH + 28), `${KEY.cancel}=ERASE`, 6)
      .setOrigin(0.5, 0)
      .setTint(0x64748b);

    this.input.keyboard!.on("keydown", this.handlePhysicalKey, this);
    this.render();
  }

  update(): void {
    this.promptText.setAlpha(this.time.now % 900 < 650 ? 1 : 0.35);

    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) {
      this.selectedRow = Phaser.Math.Wrap(this.selectedRow - 1, 0, grid.length);
      this.selectedColumn = Math.min(this.selectedColumn, grid[this.selectedRow].length - 1);
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) {
      this.selectedRow = Phaser.Math.Wrap(this.selectedRow + 1, 0, grid.length);
      this.selectedColumn = Math.min(this.selectedColumn, grid[this.selectedRow].length - 1);
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) {
      this.selectedColumn = Phaser.Math.Wrap(this.selectedColumn - 1, 0, grid[this.selectedRow].length);
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) {
      this.selectedColumn = Phaser.Math.Wrap(this.selectedColumn + 1, 0, grid[this.selectedRow].length);
      this.render();
    }

    if (Phaser.Input.Keyboard.JustDown(this.backspaceKey) || Phaser.Input.Keyboard.JustDown(this.eraseKey)) {
      this.backspace();
    }

    if (Phaser.Input.Keyboard.JustDown(this.confirmKey) || Phaser.Input.Keyboard.JustDown(this.enterKey)) {
      this.activate(grid[this.selectedRow][this.selectedColumn]);
    }
  }

  private handlePhysicalKey(event: KeyboardEvent): void {
    if (event.code === "Space" || event.code === "Enter") {
      return;
    }

    if (event.key.length !== 1 || this.name.length >= maxNameLength) {
      return;
    }

    const character = event.key.toUpperCase();

    if (!/^[A-Z'\-. ]$/.test(character)) {
      return;
    }

    this.name += character;
    this.render();
  }

  private activate(item: NameEntryItem): void {
    if (item === "BACK") {
      this.backspace();
      return;
    }

    if (item === "END") {
      this.finish();
      return;
    }

    if (this.name.length >= maxNameLength) {
      return;
    }

    this.name += item;
    this.render();
  }

  private backspace(): void {
    this.name = this.name.slice(0, -1);
    this.render();
  }

  private finish(): void {
    const trimmedName = this.name.trim() || "DAD";
    const state = getGameState();
    state.player.name = trimmedName;
    saveGameState(state);
    this.scene.start("StoryIntroScene");
  }

  private render(): void {
    const displayName = this.name.padEnd(maxNameLength, "*").slice(0, maxNameLength);
    setPixelText(this.nameText, displayName);
    const cell = this.cells[this.selectedRow][this.selectedColumn];
    this.cursorText.setPosition(cell.x - 6, cell.y);
  }
}
