/**
 * BattleScene: the one battle screen every encounter uses.
 * ─────────────────────────────────────────────────────────────────────────────
 * Runs on top of the paused field scene, Dragon Warrior style: the map stays
 * visible behind a status window (left), the enemy window (center), the
 * command window (right) and the message window (bottom).
 *
 * Start it with launchBattle() from src/game/FieldKit.ts. All turn math lives in
 * BattleManager. All enemy look, music and banter comes from enemies.json.
 */
import Phaser from "phaser";
import { BattleManager, type BattleSnapshot } from "../game/BattleManager";
import { getArea, getEnemy, getItem, type EnemyDefinition } from "../game/content";
import { getUnlockedDadSkills, type DadSkillDefinition } from "../game/dadSkills";
import { getDadBrainLine, getDadCombatLine, getDadLine, getDadMovieQuote, getEnemyBanter } from "../game/dadVoice";
import { balance } from "../game/dragonWarriorMath";
import { DialogueBox, dialogueTop } from "../game/DialogueBox";
import { music } from "../game/music/MusicDirector";
import type { BattleOutcome, DialogueLine } from "../game/engine/script";
import { getGameState, saveGameState } from "../game/session";
import { clearStatuses, removeStatus, statusLabel } from "../game/status";
import type { GameState } from "../game/state";
import { SCREEN } from "../game/screen";
import { addPixelText, setPixelText } from "../game/uiText";

export interface BattleSceneData {
  enemyId: string;
  areaId: string;
  /** Scene key to resume when the battle ends. */
  returnScene: string;
  /** Lines after "Everything goes white" on a loss. */
  defeatLines: DialogueLine[];
  onDone: (outcome: BattleOutcome) => void;
}

type Command = "FIGHT" | "SKILL" | "ITEM" | "RUN";
const COMMANDS: Command[] = ["FIGHT", "SKILL", "ITEM", "RUN"];
type Phase = "idle" | "say" | "command" | "item" | "skill";
type Choice = { command: Command; itemId?: string; skillId?: string };

const DEFAULT_BACKDROP = "#1c2630";
const TOP_H = 44; // status and command windows: 5 text lines
const DEPTH = 40; // under the DialogueBox (70+) so its speaker label stays visible

export class BattleScene extends Phaser.Scene {
  private battleData!: BattleSceneData;
  private state!: GameState;
  private enemy!: EnemyDefinition;
  private readonly battle = new BattleManager();

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private confirmKey!: Phaser.Input.Keyboard.Key;
  private cancelKey!: Phaser.Input.Keyboard.Key;
  private dialogueBox!: DialogueBox;

  private statusText!: Phaser.GameObjects.BitmapText;
  private enemyBox!: Phaser.GameObjects.Rectangle;
  private enemySprite!: Phaser.GameObjects.Image;
  private enemyText!: Phaser.GameObjects.BitmapText;
  private commandBox!: Phaser.GameObjects.Rectangle;
  private commandText!: Phaser.GameObjects.BitmapText;
  private itemBox!: Phaser.GameObjects.Rectangle;
  private itemText!: Phaser.GameObjects.BitmapText;

  private phase: Phase = "idle";
  private selectedCommand = 0;
  private selectedItem = 0;
  private itemChoices: string[] = [];
  private selectedSkill = 0;
  private skillChoices: DadSkillDefinition[] = [];
  private queue: DialogueLine[] = [];
  private resolveSay?: () => void;
  private resolveChoice?: (choice: Choice) => void;

  constructor() {
    super("BattleScene");
  }

  init(data: BattleSceneData): void {
    this.battleData = data;
    this.state = getGameState();
    this.enemy = getEnemy(data.enemyId);
    this.phase = "idle";
    this.selectedCommand = 0;
    this.queue = [];
  }

  create(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.confirmKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.cancelKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    this.createWindows();
    this.dialogueBox = new DialogueBox(this);
    this.startMusic();

    void this.run();
  }

  update(_time: number, delta: number): void {
    this.dialogueBox.update(delta);
    const confirm = Phaser.Input.Keyboard.JustDown(this.confirmKey);

    if (this.phase === "say") {
      if (confirm) this.advanceSay();
      return;
    }

    if (this.phase === "command") {
      this.navigateCommands();
      if (confirm) this.chooseCommand();
      return;
    }

    if (this.phase === "item") {
      this.navigateItems();
      if (Phaser.Input.Keyboard.JustDown(this.cancelKey)) {
        this.closeItems();
        return;
      }
      if (confirm) this.chooseItem();
      return;
    }

    if (this.phase === "skill") {
      this.navigateSkills();
      if (Phaser.Input.Keyboard.JustDown(this.cancelKey)) {
        this.closeSkills();
        return;
      }
      if (confirm) this.chooseSkill();
    }
  }

  // ── Battle loop ────────────────────────────────────────────────────────────

  private async run(): Promise<void> {
    const start = this.battle.start(this.enemy, this.state);
    this.renderPanels(start);

    if (start.modifierMessages.length > 0) {
      await this.say(start.modifierMessages.map((text) => ({ speaker: "BATTLE", text })));
    }

    if (start.ambushed && start.message) {
      if (start.defeated) {
        await this.defeat(start.message);
        return;
      }
      await this.say([
        { speaker: "AMBUSH", text: start.message },
        { speaker: "DAD", text: getDadMovieQuote("ambush") },
      ]);
    }

    for (;;) {
      const choice = await this.chooseAction();
      const result = choice.command === "FIGHT" ? this.battle.useFight(this.state)
        : choice.command === "SKILL" ? this.battle.useDadSkill(this.state, choice.skillId)
        : choice.command === "ITEM" ? this.battle.useItem(this.state, choice.itemId)
        : this.battle.useRun(this.state);
      this.renderPanels(result);

      if (result.victory) {
        music.playJingle(this, "victory");
        await this.say([
          { speaker: "BATTLE", text: result.message },
          { speaker: "DAD'S BRAIN", text: getDadBrainLine("victory") },
          { speaker: "DAD", text: getDadLine("selfTalk", "victory") },
        ]);
        this.finish("victory");
        return;
      }

      if (result.escaped) {
        await this.say([
          { speaker: "BATTLE", text: result.message },
          { speaker: "DAD'S BRAIN", text: getDadBrainLine("basement") },
        ]);
        this.finish("escape");
        return;
      }

      await this.say([{ speaker: "BATTLE", text: result.message }]);

      // Mid-fight phase (the Hydra loses a head, then grows it back).
      for (const phase of result.phases ?? []) {
        if (phase.texture) this.enemySprite.setTexture(phase.texture);
        // Every phase gets a hit of feedback, art swap or not.
        this.cameras.main.flash(180, 248, 248, 248);
        this.cameras.main.shake(220, 0.012);
        this.renderPanels(this.battle.getSnapshot(this.state));
        await this.say([{ speaker: "BATTLE", text: phase.message }]);
      }

      const enemyTurn = this.battle.useEnemyTurn(this.state);
      this.renderPanels(enemyTurn);

      if (enemyTurn.fled) {
        await this.say([{ speaker: "BATTLE", text: enemyTurn.message }]);
        this.finish("escape");
        return;
      }

      if (enemyTurn.defeated) {
        await this.defeat(enemyTurn.message);
        return;
      }

      const banterKey = this.battle.banter;
      const mood = enemyTurn.heroHp <= enemyTurn.heroMaxHp * 0.3 ? "lowHp" : "takingDamage";
      const commentary = banterKey ? getEnemyBanter(banterKey) : getDadCombatLine(mood);
      await this.say([{ speaker: "BATTLE", text: `${enemyTurn.message}\n${commentary}` }]);
    }
  }

  private async defeat(message: string): Promise<void> {
    music.playJingle(this, "defeat");
    // Knockout penalty (Dragon Warrior style): keep XP, items and quest
    // progress, lose a share of Love Points (rounded up), wake up healed.
    const penalty = balance.defeat;
    const player = this.state.player;
    const lovePointsLost = Math.min(player.cash, Math.ceil(player.cash * penalty.cashLossFraction));
    player.cash -= lovePointsLost;
    if (penalty.restoreHp) player.hp = player.maxHp;
    if (penalty.restoreDadPoints) player.dadPoints = player.maxDadPoints;
    clearStatuses(this.state); // Dad wakes up in the recliner, good as new
    saveGameState(this.state);

    await this.say([
      { speaker: "BATTLE", text: message },
      { speaker: "NARRATOR", text: "Everything goes white, then beige, then suspiciously recliner-shaped." },
      ...this.battleData.defeatLines,
      {
        speaker: "NARRATOR",
        text: lovePointsLost > 0
          ? `DAD LOVE -${lovePointsLost}. Half the Love Points are gone.`
          : "No Love Points left to lose. Small mercies.",
      },
    ]);

    this.finish("defeat");
  }

  private finish(outcome: BattleOutcome): void {
    // Off balance lasts one fight: the one Dad started wobbly.
    if (this.battle.startedWobbly) removeStatus(this.state, "wobbly");
    saveGameState(this.state);
    this.phase = "idle";
    this.stopMusic();
    const { onDone, returnScene } = this.battleData;
    this.scene.resume(returnScene);
    this.scene.stop();
    onDone(outcome);
  }

  // ── Messages ───────────────────────────────────────────────────────────────

  private say(lines: DialogueLine[]): Promise<void> {
    this.hideCommands();
    this.queue = [...lines];
    this.phase = "say";
    this.showLine(this.queue.shift()!);
    return new Promise((resolve) => { this.resolveSay = resolve; });
  }

  private advanceSay(): void {
    if (this.dialogueBox.advance() !== "done") return;
    const next = this.queue.shift();
    if (next) {
      this.showLine(next);
      return;
    }
    this.phase = "idle";
    const resolve = this.resolveSay;
    this.resolveSay = undefined;
    resolve?.();
  }

  private showLine(line: DialogueLine): void {
    const label = line.speaker === "DAD" ? (this.state.player.name || "DAD") : line.speaker;
    this.dialogueBox.show(line.text, label, line.speaker);
  }

  // ── Commands ───────────────────────────────────────────────────────────────

  private chooseAction(): Promise<Choice> {
    this.phase = "command";
    this.showLine({ speaker: "BATTLE", text: "Command?" });
    this.renderCommands();
    return new Promise((resolve) => { this.resolveChoice = resolve; });
  }

  private navigateCommands(): void {
    const { up, down, left, right } = this.cursors;
    const before = this.selectedCommand;
    // One column (portrait). Left/right also step, so either habit works.
    if (Phaser.Input.Keyboard.JustDown(up) || Phaser.Input.Keyboard.JustDown(left)) this.selectedCommand = Phaser.Math.Wrap(this.selectedCommand - 1, 0, 4);
    if (Phaser.Input.Keyboard.JustDown(down) || Phaser.Input.Keyboard.JustDown(right)) this.selectedCommand = Phaser.Math.Wrap(this.selectedCommand + 1, 0, 4);
    if (before !== this.selectedCommand) this.renderCommands();
  }

  private chooseCommand(): void {
    const command = COMMANDS[this.selectedCommand];

    if (command === "ITEM") {
      this.itemChoices = this.usableItems();
      if (this.itemChoices.length > 0) {
        this.openItems();
        return;
      }
    }

    if (command === "SKILL") {
      this.openSkills();
      return;
    }

    this.submit({ command });
  }

  private submit(choice: Choice): void {
    this.phase = "idle";
    this.hideCommands();
    const resolve = this.resolveChoice;
    this.resolveChoice = undefined;
    resolve?.(choice);
  }

  private usableItems(): string[] {
    const seen = new Set<string>();
    for (const itemId of this.state.player.inventory) {
      const item = getItem(itemId);
      if (item?.kind === "consumable") seen.add(itemId);
    }
    return [...seen];
  }

  private openItems(): void {
    this.phase = "item";
    this.selectedItem = 0;
    this.renderItems();
  }

  private closeItems(): void {
    this.itemBox.setVisible(false);
    this.itemText.setVisible(false);
    this.phase = "command";
    this.renderCommands();
  }

  private navigateItems(): void {
    const count = this.itemChoices.length + 1; // + BACK
    const before = this.selectedItem;
    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) this.selectedItem = Phaser.Math.Wrap(this.selectedItem - 1, 0, count);
    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) this.selectedItem = Phaser.Math.Wrap(this.selectedItem + 1, 0, count);
    if (before !== this.selectedItem) this.renderItems();
  }

  private chooseItem(): void {
    if (this.selectedItem >= this.itemChoices.length) {
      this.closeItems();
      return;
    }
    this.submit({ command: "ITEM", itemId: this.itemChoices[this.selectedItem] });
  }

  // ── Dad Skills picker ──────────────────────────────────────────────────────

  private openSkills(): void {
    this.skillChoices = getUnlockedDadSkills(this.state.player.level, this.state);
    this.phase = "skill";
    // Keep the cursor on the last skill used while Dad can still afford it,
    // otherwise start on the first affordable one.
    const dp = this.state.player.dadPoints;
    const last = this.skillChoices[this.selectedSkill];
    if (!last || last.cost > dp) {
      this.selectedSkill = Math.max(0, this.skillChoices.findIndex((skill) => skill.cost <= dp));
    }
    this.renderSkills();
  }

  private closeSkills(): void {
    this.itemBox.setVisible(false);
    this.itemText.setVisible(false);
    this.phase = "command";
    this.renderCommands();
  }

  private navigateSkills(): void {
    const count = this.skillChoices.length + 1; // + BACK
    const before = this.selectedSkill;
    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) this.selectedSkill = Phaser.Math.Wrap(this.selectedSkill - 1, 0, count);
    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) this.selectedSkill = Phaser.Math.Wrap(this.selectedSkill + 1, 0, count);
    if (before !== this.selectedSkill) {
      this.renderSkills();
    }
  }

  private chooseSkill(): void {
    if (this.selectedSkill >= this.skillChoices.length) {
      this.closeSkills();
      return;
    }
    const skill = this.skillChoices[this.selectedSkill];
    if (skill.cost > this.state.player.dadPoints) {
      // Stay in the menu (the footer already says why): a wasted turn on
      // "not enough DP" just feels bad.
      return;
    }
    this.submit({ command: "SKILL", skillId: skill.id });
  }

  /** Footer line: what the highlighted skill does, or why Dad can't use it. */
  private describeSelectedSkill(dp: number): string {
    const skill = this.skillChoices[this.selectedSkill];
    if (!skill) return `HAVE ${dp}/${this.state.player.maxDadPoints} DP`;
    if (skill.cost > dp) return `NEED ${skill.cost} DP, HAVE ${dp}`;
    if (skill.kind === "heal") return `HEALS ${skill.healMin ?? 10}-${skill.healMax ?? 16} HP`;
    return `HITS FOR ${skill.damageMin ?? 5}-${skill.damageMax ?? 8}`;
  }

  private renderSkills(): void {
    const dp = this.state.player.dadPoints;
    // The pixel font is proportional, so the cost goes first to keep a clean
    // column. Skills Dad can't afford get an "x" instead of a blank margin.
    const rows = this.skillChoices.map((skill, i) => {
      const cursor = i === this.selectedSkill ? ">" : skill.cost > dp ? "x" : " ";
      return `${cursor}${skill.cost}DP ${skill.name}`;
    });
    rows.push(`${this.selectedSkill === this.skillChoices.length ? ">" : " "}BACK`);
    rows.push(` ${this.describeSelectedSkill(dp)}`);
    this.showPicker(rows);
    this.itemText.setVisible(true);
    this.commandBox.setVisible(false);
    this.commandText.setVisible(false);
  }

  // ── Windows ────────────────────────────────────────────────────────────────

  /**
   * Portrait battle layout (any SCREEN size, min 144x240):
   *
   *   ┌ status ─────┐┌ commands ──┐   top row, TOP_H tall
   *   └─────────────┘└────────────┘
   *   ┌ enemy window ──────────────┐   name/HP at the top, sprite stands on the bottom
   *   │            (sprite)        │   edge at native size (48 regular, 96 boss)
   *   └────────────────────────────┘
   *   ┌ message window ─────────────┐  shared DialogueBox
   *
   * Item and skill pickers open over the enemy window, full width.
   */
  private createWindows(): void {
    const { w } = SCREEN;
    const panel = (x: number, y: number, pw: number, ph: number, fill = 0x111827) =>
      this.add.rectangle(x, y, pw, ph, fill, 0.94).setOrigin(0, 0).setStrokeStyle(2, 0xf8fafc).setDepth(DEPTH);

    const half = Math.floor((w - 12) / 2);
    panel(4, 4, half, TOP_H);
    this.statusText = addPixelText(this, 9, 8, "", 7).setDepth(DEPTH + 1);

    const view = this.enemy.battleView ?? {};
    const backdrop = view.backdrop ?? getArea(this.battleData.areaId).backdrop ?? DEFAULT_BACKDROP;
    // Sprites made to the v1.4 standard (48 px regular, 96 px boss) draw at native size, so
    // every source pixel is one game pixel. Enemies that still set width/height (older art,
    // 128 px sources) keep the squash-to-fit path until their art is redone.
    const texture = this.enemy.battleTexture ?? "__MISSING";
    const legacy = view.width !== undefined || view.height !== undefined;
    const boxTop = 4 + TOP_H + 4;
    const boxBottom = dialogueTop() - 3;
    const boxH = boxBottom - boxTop;
    const cx = Math.floor(w / 2);
    this.enemyBox = this.add.rectangle(4, boxTop, w - 8, boxH, Phaser.Display.Color.HexStringToColor(backdrop).color)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0xf8fafc)
      .setDepth(DEPTH);
    this.enemySprite = legacy
      ? this.add.image(cx, boxBottom - 3, texture).setOrigin(0.5, 1).setDisplaySize(view.width ?? 42, view.height ?? 42)
      : this.add.image(cx, boxBottom - 3, texture).setOrigin(0.5, 1); // scale 1: one texel per game pixel
    this.enemySprite.setDepth(DEPTH + 1).setVisible(Boolean(this.enemy.battleTexture));
    if (view.tint) this.enemySprite.setTint(Phaser.Display.Color.HexStringToColor(view.tint).color);
    this.enemyText = addPixelText(this, 9, boxTop + 4, "", 6).setMaxWidth(w - 18).setDepth(DEPTH + 2);

    const cmdX = 4 + half + 4;
    this.commandBox = panel(cmdX, 4, w - cmdX - 4, TOP_H).setVisible(false);
    this.commandText = addPixelText(this, cmdX + 5, 8, "", 7).setDepth(DEPTH + 1).setVisible(false);

    this.itemBox = panel(4, boxTop, w - 8, 40).setDepth(DEPTH + 2).setVisible(false);
    this.itemText = addPixelText(this, 9, boxTop + 5, "", 6).setMaxWidth(w - 18).setDepth(DEPTH + 3).setVisible(false);
  }

  /** Item / skill list over the enemy window. */
  private showPicker(rows: string[]): void {
    setPixelText(this.itemText, rows.join("\n"));
    const height = this.itemText.getTextBounds(true).local.height + 10;
    this.itemBox.setSize(SCREEN.w - 8, height).setVisible(true);
  }

  private renderPanels(snap: BattleSnapshot): void {
    const p = this.state.player;
    const status = statusLabel(this.state, "\n");
    // Love points and XP live in the menu; the battle panel keeps what a fight needs.
    setPixelText(this.statusText, `${p.name || "DAD"}\nLV ${p.level}\nHP ${snap.heroHp}/${snap.heroMaxHp}\nDP ${p.dadPoints}/${p.maxDadPoints}${status ? `\n${status.split("\n")[0]}` : ""}`);
    const gauge = this.battle.pressureGauge;
    setPixelText(this.enemyText, `${snap.enemy.name}\nHP ${snap.enemyHp}/${snap.enemyMaxHp}${gauge ? `\n${gauge}` : ""}`);
    this.enemySprite.setAlpha(snap.enemyHp <= 0 ? 0.25 : 1);
  }

  private renderCommands(): void {
    const label = (i: number) => `${i === this.selectedCommand ? ">" : " "}${COMMANDS[i]}`;
    setPixelText(this.commandText, COMMANDS.map((_, i) => label(i)).join("\n"));
    this.commandBox.setVisible(true);
    this.commandText.setVisible(true);
  }

  private renderItems(): void {
    const counts = (itemId: string) => this.state.player.inventory.filter((id) => id === itemId).length;
    const rows = this.itemChoices.map((itemId, i) => {
      const name = (getItem(itemId)?.name ?? itemId).slice(0, 12);
      const count = counts(itemId);
      return `${i === this.selectedItem ? ">" : " "}${name}${count > 1 ? ` x${count}` : ""}`;
    });
    rows.push(`${this.selectedItem === this.itemChoices.length ? ">" : " "}BACK`);
    this.showPicker(rows);
    this.itemText.setVisible(true);
    this.commandBox.setVisible(false);
    this.commandText.setVisible(false);
  }

  private hideCommands(): void {
    this.commandBox?.setVisible(false);
    this.commandText?.setVisible(false);
    this.itemBox?.setVisible(false);
    this.itemText?.setVisible(false);
  }

  // ── Music ──────────────────────────────────────────────────────────────────

  private startMusic(): void {
    const track = this.enemy.music ?? getArea(this.battleData.areaId).battleMusic ?? "battle";
    music.playBattle(this, track);
  }

  private stopMusic(): void {
    music.endBattle(this);
  }
}
