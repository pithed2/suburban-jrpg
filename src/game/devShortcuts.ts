import Phaser from "phaser";
import {
  clearSavedGameState,
  getGameState,
  saveGameState,
  startFirstQuestGameState,
  startQuestGameState,
} from "./session";
import { devQuestJumpCount } from "./devQuestJump";

export function installDevShortcuts(scene: Phaser.Scene): void {
  const keyboard = scene.input.keyboard;

  if (!keyboard) {
    return;
  }

  keyboard.on("keydown", (event: KeyboardEvent) => {
    if (!event.shiftKey) {
      return;
    }

    if (event.code === "KeyD") {
      event.preventDefault();
      event.stopImmediatePropagation();
      startFirstQuestGameState(getGameState().player.name || "DAD");
      scene.scene.start("NeighborhoodScene");
      return;
    }

    if (event.code === "KeyC") {
      event.preventDefault();
      event.stopImmediatePropagation();
      clearSavedGameState();
      scene.scene.start("NameEntryScene");
      return;
    }

    // Shift+1, Shift+2, Shift+3: jump to the start of quest N with matching level, gear and flags.
    const questDigit = event.code.startsWith("Digit") ? Number(event.code.slice(5)) : 0;
    if (questDigit >= 1 && questDigit <= devQuestJumpCount) {
      event.preventDefault();
      event.stopImmediatePropagation();
      startQuestGameState(questDigit, getGameState().player.name || "DAD");
      // eslint-disable-next-line no-console
      console.info(`Dev shortcut: jumped to quest ${questDigit}`);
      scene.scene.start("NeighborhoodScene");
      return;
    }

    if (event.code === "KeyE") {
      event.preventDefault();
      event.stopImmediatePropagation();
      const state = getGameState();
      state.flags.devRandomEncountersDisabled = !state.flags.devRandomEncountersDisabled;
      saveGameState(state);
      // eslint-disable-next-line no-console
      console.info(
        `Dev shortcut: random encounters ${state.flags.devRandomEncountersDisabled ? "disabled" : "enabled"}`,
      );
    }
  });
}
