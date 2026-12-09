import Phaser from "phaser";
import { SCREEN } from "./screen";
import { addPixelText, setPixelText } from "./uiText";

type AdvanceResult = "revealed" | "page" | "done";

/**
 * Portrait layout (any SCREEN size):
 *
 *   ┌──────────────────────────┐
 *   │ [face] NAME              │   face row: 32x32 face, speaker name beside it
 *   │ text text text text text │
 *   │ text text text text text │   4 lines, full width
 *   │ text text text text    ▼ │
 *   └──────────────────────────┘
 *
 * Speakers without a face (SYSTEM, BATTLE, a monster) get "-- NAME --" on the
 * top border and use the whole box for text.
 */
const MARGIN = 4;
const PAD = 6;
const FACE = 32;
const LINE_H = 7; // round_6x6 lineHeight
const CHAR_W = 6;
const FACE_LINES = 4;
export const DIALOGUE_BOX_H = PAD + FACE + 4 + FACE_LINES * LINE_H + PAD - 2;
/** Top edge of the dialogue box, so other layouts can stay clear of it. */
export const dialogueTop = () => SCREEN.h - MARGIN - DIALOGUE_BOX_H;

const msPerCharacter = 48;
const defaultTextTint = 0xf8fafc;
const itemGainTextTint = 0xef4444;
const nameTint = 0xfb923c;
// Dad's Brain talks to himself: pale pink name and text (NES $35 / $3D-ish).
const brainNameTint = 0xf878f8;
const brainTextTint = 0xf8d8f8;

const PORTRAIT_KEYS: Record<string, string> = {
  "DAD": "portrait-dad",
  "WIFE": "portrait-wife",
  "NARRATOR": "portrait-narrator",
  "DAD'S BRAIN": "portrait-dads-brain",
  "KID": "portrait-kid",
  "DAD (TEXT)": "portrait-dad",
  "WIFE (TEXT)": "portrait-wife",
  "NOAH": "portrait-kid",
  "NOAH (TEXT)": "portrait-kid",
  "MRS. OKAFOR": "portrait-okafor",
  "CLERK": "portrait-clerk",
  "DAVE": "portrait-dave",
  "DAVE'S SON": "portrait-dave-son",
  "MOM": "portrait-mom",
};

export class DialogueBox {
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly speakerBreak: Phaser.GameObjects.Rectangle;
  private readonly speakerLabel: Phaser.GameObjects.BitmapText;
  private readonly portraitFrame: Phaser.GameObjects.Rectangle;
  private readonly portraitDivider: Phaser.GameObjects.Rectangle;
  private readonly portraitImage: Phaser.GameObjects.Image;
  private readonly faceName: Phaser.GameObjects.BitmapText;
  private readonly text: Phaser.GameObjects.BitmapText;
  private readonly moreMarker: Phaser.GameObjects.BitmapText;
  private pages: string[] = [];
  private pageIndex = 0;
  private visibleCharacters = 0;
  private elapsedMs = 0;
  private isTyping = false;
  private readonly left = MARGIN;
  private readonly top = dialogueTop();
  private readonly width = SCREEN.w - 2 * MARGIN;
  private readonly charsPerLine = Math.floor((SCREEN.w - 2 * MARGIN - 2 * PAD) / CHAR_W);
  private linesPerPage = FACE_LINES;

  constructor(scene: Phaser.Scene) {
    const { left, top, width } = this;
    this.box = scene.add.rectangle(left, top, width, DIALOGUE_BOX_H, 0x111827, 0.94)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0xf8fafc)
      .setDepth(69)
      .setScrollFactor(0)
      .setVisible(false);

    this.speakerBreak = scene.add.rectangle(left + PAD, top, 76, 8, 0x111827, 1)
      .setOrigin(0, 0.5)
      .setDepth(71)
      .setScrollFactor(0)
      .setVisible(false);

    this.speakerLabel = addPixelText(scene, left + PAD + 4, top - 3, "-- DAD --", 6)
      .setTint(nameTint)
      .setDepth(72)
      .setScrollFactor(0)
      .setVisible(false);

    const faceX = left + PAD + FACE / 2;
    const faceY = top + PAD + FACE / 2;
    this.portraitImage = scene.add.image(faceX, faceY, "portrait-dad")
      .setDisplaySize(FACE, FACE)
      .setDepth(70)
      .setScrollFactor(0)
      .setVisible(false);

    this.portraitFrame = scene.add.rectangle(faceX, faceY, FACE + 4, FACE + 4)
      .setStrokeStyle(1, 0xf8fafc, 0.6)
      .setDepth(71)
      .setScrollFactor(0)
      .setVisible(false);

    // Thin rule under the face row.
    this.portraitDivider = scene.add.rectangle(left + PAD, top + PAD + FACE + 3, width - 2 * PAD, 1, 0xf8fafc, 0.3)
      .setOrigin(0, 0)
      .setDepth(71)
      .setScrollFactor(0)
      .setVisible(false);

    this.faceName = addPixelText(scene, left + PAD + FACE + 8, top + PAD + 2, "", 6)
      .setTint(nameTint)
      .setMaxWidth(width - FACE - 2 * PAD - 8)
      .setDepth(72)
      .setScrollFactor(0)
      .setVisible(false);

    this.text = addPixelText(scene, left + PAD, top + PAD + FACE + 6, "", 7)
      .setDepth(71)
      .setScrollFactor(0)
      .setVisible(false);

    this.moreMarker = addPixelText(scene, left + width - PAD - 6, top + DIALOGUE_BOX_H - PAD - 5, "▼", 6)
      .setTint(0xfacc15)
      .setDepth(72)
      .setScrollFactor(0)
      .setVisible(false);
  }

  show(message: string, speaker = "DAD", portraitRole: string = speaker): void {
    const portraitKey = PORTRAIT_KEYS[portraitRole];
    const isBrain = portraitRole === "DAD'S BRAIN";
    this.linesPerPage = portraitKey
      ? FACE_LINES
      : Math.floor((DIALOGUE_BOX_H - 2 * PAD) / LINE_H);

    this.pages = paginate(message, this.charsPerLine, this.linesPerPage);
    this.pageIndex = 0;
    this.visibleCharacters = 0;
    this.elapsedMs = 0;
    this.isTyping = true;

    this.box.setVisible(true);

    if (portraitKey) {
      this.portraitImage.setTexture(portraitKey).setVisible(true);
      this.portraitFrame.setVisible(true);
      this.portraitDivider.setVisible(true);
      setPixelText(this.faceName, isBrain ? `${speaker}\n(THINKING)` : speaker);
      this.faceName.setTint(isBrain ? brainNameTint : nameTint).setVisible(true);
      this.speakerBreak.setVisible(false);
      this.speakerLabel.setVisible(false);
      this.text.setPosition(this.left + PAD, this.top + PAD + FACE + 6);
    } else {
      this.portraitImage.setVisible(false);
      this.portraitFrame.setVisible(false);
      this.portraitDivider.setVisible(false);
      this.faceName.setVisible(false);

      const speakerText = `-- ${speaker} --`;
      const speakerBreakWidth = Math.max(44, speakerText.length * CHAR_W + 8);
      this.speakerBreak.setDisplaySize(speakerBreakWidth, 8).setVisible(true);
      setPixelText(this.speakerLabel, speakerText);
      this.speakerLabel.setVisible(true);
      this.text.setPosition(this.left + PAD, this.top + PAD + 1);
    }

    const tint = isItemGainMessage(speaker, message)
      ? itemGainTextTint
      : isBrain ? brainTextTint : defaultTextTint;
    this.text.setTint(tint);
    this.text.setVisible(true);
    this.render();
  }

  update(deltaMs: number): void {
    if (!this.isTyping) {
      this.updateMarker();
      return;
    }

    this.elapsedMs += deltaMs;
    const targetCharacters = Math.min(
      this.currentPage().length,
      Math.floor(this.elapsedMs / msPerCharacter),
    );

    if (targetCharacters !== this.visibleCharacters) {
      this.visibleCharacters = targetCharacters;
      this.render();
    }

    if (this.visibleCharacters >= this.currentPage().length) {
      this.isTyping = false;
      this.updateMarker();
    }
  }

  advance(): AdvanceResult {
    if (this.isTyping) {
      this.revealPage();
      return "revealed";
    }

    if (this.pageIndex < this.pages.length - 1) {
      this.pageIndex += 1;
      this.visibleCharacters = 0;
      this.elapsedMs = 0;
      this.isTyping = true;
      this.render();
      return "page";
    }

    return "done";
  }

  hide(): void {
    this.pages = [];
    this.pageIndex = 0;
    this.visibleCharacters = 0;
    this.elapsedMs = 0;
    this.isTyping = false;
    this.box.setVisible(false);
    this.speakerBreak.setVisible(false);
    this.speakerLabel.setVisible(false);
    this.portraitImage.setVisible(false);
    this.portraitFrame.setVisible(false);
    this.portraitDivider.setVisible(false);
    this.faceName.setVisible(false);
    this.text.setVisible(false);
    this.moreMarker.setVisible(false);
  }

  private revealPage(): void {
    this.visibleCharacters = this.currentPage().length;
    this.isTyping = false;
    this.render();
  }

  private render(): void {
    setPixelText(this.text, this.currentPage().slice(0, this.visibleCharacters));
    this.updateMarker();
  }

  private updateMarker(): void {
    this.moreMarker.setVisible(!this.isTyping && this.pageIndex < this.pages.length - 1);
  }

  private currentPage(): string {
    return this.pages[this.pageIndex] ?? "";
  }
}

function paginate(message: string, charsPerLine: number, linesPerPage: number): string[] {
  const lines = wrapMessage(message, charsPerLine);
  const pages: string[] = [];

  for (let index = 0; index < lines.length; index += linesPerPage) {
    pages.push(lines.slice(index, index + linesPerPage).join("\n"));
  }

  return pages.length > 0 ? pages : [""];
}

function wrapMessage(message: string, charsPerLine: number): string[] {
  return message
    .split("\n")
    .flatMap((paragraph) => wrapParagraph(paragraph, charsPerLine));
}

function wrapParagraph(paragraph: string, charsPerLine: number): string[] {
  const words = paragraph.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    if (word.length > charsPerLine) {
      if (currentLine) {
        lines.push(currentLine);
        currentLine = "";
      }
      lines.push(...splitLongWord(word, charsPerLine));
      continue;
    }

    const nextLine = currentLine ? `${currentLine} ${word}` : word;

    if (nextLine.length > charsPerLine) {
      lines.push(currentLine);
      currentLine = word;
      continue;
    }

    currentLine = nextLine;
  }

  if (currentLine || lines.length === 0) {
    lines.push(currentLine);
  }

  return lines;
}

function splitLongWord(word: string, charsPerLine: number): string[] {
  const chunks: string[] = [];

  for (let index = 0; index < word.length; index += charsPerLine) {
    chunks.push(word.slice(index, index + charsPerLine));
  }

  return chunks;
}

function isItemGainMessage(speaker: string, message: string): boolean {
  if (speaker !== "SYSTEM") return false;
  return /\b(YOU GAINED|FOUND|HAD FOUND)\b/i.test(message);
}
