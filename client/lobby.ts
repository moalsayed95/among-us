// The bar below the island: who we wait for, and the buttons only the host has.
import { BIRDS, MIN_PLAYERS, type Status } from "../shared/protocol.ts";
import { setText } from "./text.ts";

const text = document.querySelector<HTMLElement>("#lobby-text")!;
const start = document.querySelector<HTMLButtonElement>("#start")!;
const end = document.querySelector<HTMLButtonElement>("#end")!;
const again = document.querySelector<HTMLButtonElement>("#again")!;

/** Calls `onPress` with what the host wants. "end" leads back to the lobby. */
export function onHostButton(onPress: (type: "start" | "end") => void): void {
  for (const [button, type] of [[start, "start"], [end, "end"], [again, "end"]] as const) {
    button.addEventListener("click", () => {
      onPress(type);
      button.blur();
    });
  }
}

export function showLobby(status: Status): void {
  const isHost = status.host === status.you;
  const inLobby = status.phase === "lobby";
  const missing = MIN_PLAYERS - status.crew.length;
  const host = BIRDS[status.crew.find((member) => member.id === status.host)?.bird ?? 0];

  // Hiding a button is only polite. The server checks who sent the message.
  start.hidden = !isHost || !inLobby;
  start.disabled = missing > 0;
  end.hidden = !isHost || inLobby || status.phase === "over";
  again.hidden = !isHost;

  if (!inLobby) setText(text, "");
  else if (missing > 0) setText(text, `Waiting for ${missing} more ${missing === 1 ? "bird" : "birds"}`);
  else setText(text, isHost ? "Everyone is here" : `The ${host} starts the match`);
  text.hidden = text.textContent === "";
}
