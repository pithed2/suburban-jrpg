import Phaser from "phaser";
import {
  clearSavedGameState,
  getGameState,
  jumpToQuestGameState,
  saveGameState,
  startFirstQuestGameState,
} from "./session";

export function installDevShortcuts(scene: Phaser.Scene): void {
  const keyboard = scene.input.keyboard;

  if (!keyboard) {
    return;
  }

  keyboard.on("keydown", (event: KeyboardEvent) => {
    if (!event.shiftKey) {
      return;
    }

    // Shift+D and Shift+C throw away progress, so they only work in `npm run dev`.
    // In a real build the dev menu's CLEAR SAVE (with a confirm) or the title
    // screen's NEW GAME do it.
    if (event.code === "KeyD" && import.meta.env.DEV) {
      event.preventDefault();
      event.stopImmediatePropagation();
      startFirstQuestGameState(getGameState().player.name || "DAD");
      scene.scene.start("NeighborhoodScene");
      return;
    }

    // Shift+1 to Shift+9: jump to the start of that quest with earlier quests done.
    const digit = /^Digit([1-9])$/.exec(event.code);
    if (digit) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const questNumber = Number(digit[1]);
      if (jumpToQuestGameState(questNumber)) {
        // eslint-disable-next-line no-console
        console.info(`Dev shortcut: jumped to quest ${questNumber}`);
        scene.scene.start("NeighborhoodScene");
      } else {
        // eslint-disable-next-line no-console
        console.info(`Dev shortcut: quest ${questNumber} has no devJump data`);
      }
      return;
    }

    if (event.code === "KeyC" && import.meta.env.DEV) {
      event.preventDefault();
      event.stopImmediatePropagation();
      clearSavedGameState();
      scene.scene.start("NameEntryScene");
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
