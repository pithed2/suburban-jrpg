/**
 * HDCutScene: the drive to Dome Hepot.
 *
 * Tile street (lawn grass, sidewalk, road) with Andy's car sprite driving left to right.
 * Lines play in the shared DialogueBox. The store front tiles do not exist yet, so the
 * car drives off the right edge and the scene fades into HardwareStoreScene.
 */
import Phaser from "phaser";
import { DialogueBox, dialogueTop } from "../game/DialogueBox";
import { SCREEN } from "../game/screen";
import { DialogueRunner, type DialogueInput } from "../game/DialogueRunner";
import { LAWN } from "../game/lawnTiles";

const LINES: DialogueInput[] = [
  { speaker: "NARRATOR",    text: "Dad jumps in the old cruiser, keys jangling with purpose." },
  { speaker: "NARRATOR",    text: "The path to THEE Dome Hepot. A path Dad knows all too well." },
  { speaker: "DAD'S BRAIN", text: "It's a wonderland in there. A fluorescent, orange-aproned wonderland." },
];

const TILE = 16;
// NES palette (tools/nes-palette.json).
const ASPHALT = 0x7c7c7c;
const SIDEWALK = 0xbcbcbc;
const CURB = 0xf8f8f8;
const DASH = 0xf8b800;
const CAR_SPEED = 48; // px per second, from Andy's car manifest

export class HDCutScene extends Phaser.Scene {
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private dialogueBox!: DialogueBox;
  private readonly runner = new DialogueRunner();
  private leaving = false;

  constructor() {
    super("HDCutScene");
  }

  create(): void {
    this.leaving = false;
    this.spaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.cameras.main.setBackgroundColor(0x000000);

    this.drawStreet();
    this.driveCar();

    this.dialogueBox = new DialogueBox(this);
    const first = this.runner.start(LINES, () => this.leave());
    if (first) this.dialogueBox.show(first.text, first.speaker);
  }

  update(_time: number, delta: number): void {
    this.dialogueBox.update(delta);
    if (!Phaser.Input.Keyboard.JustDown(this.spaceKey)) return;
    if (this.dialogueBox.advance() !== "done") return;
    const next = this.runner.advance();
    if (next) this.dialogueBox.show(next.text, next.speaker);
  }

  private drawStreet(): void {
    const W = SCREEN.w;
    // Grass everywhere, then the street band centered in the space above the dialogue box.
    for (let x = 0; x < W; x += TILE) {
      for (let y = -SCREEN.h; y < 2 * SCREEN.h; y += TILE) this.add.image(x + 8, y + 8, "lawn-tiles", LAWN.grass);
    }
    this.cameras.main.setScroll(0, -this.streetOffset());
    // Sidewalks with seams, curbs, road, center dashes.
    this.add.rectangle(0, 48, W, 10, SIDEWALK).setOrigin(0, 0);
    this.add.rectangle(0, 102, W, 10, SIDEWALK).setOrigin(0, 0);
    for (let x = 0; x < W; x += 16) {
      this.add.rectangle(x, 48, 1, 10, ASPHALT).setOrigin(0, 0);
      this.add.rectangle(x, 102, 1, 10, ASPHALT).setOrigin(0, 0);
    }
    this.add.rectangle(0, 58, W, 2, CURB).setOrigin(0, 0);
    this.add.rectangle(0, 60, W, 40, ASPHALT).setOrigin(0, 0);
    this.add.rectangle(0, 100, W, 2, CURB).setOrigin(0, 0);
    for (let x = 4; x < W; x += 24) this.add.rectangle(x, 79, 12, 2, DASH).setOrigin(0, 0);
  }

  /** Street art is drawn for y 48..112; this shifts it to the middle of the open area. */
  private streetOffset(): number {
    return Math.floor((dialogueTop() - 112 - 48) / 2);
  }

  private driveCar(): void {
    const W = SCREEN.w;
    // Anchor at the wheel baseline (manifest: x 16, y 14). Near lane, heading right.
    const car = this.add.image(-20, 97, "car-cruiser").setOrigin(0.5, 14 / 16);
    const distance = W + 40;
    this.tweens.add({
      targets: car,
      x: W + 20,
      duration: (distance / CAR_SPEED) * 1000,
      onUpdate: () => { car.y = 97 + (Math.floor(car.x / 8) % 2); }, // 1 px bob on the bumps
    });
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("HardwareStoreScene"));
  }
}
