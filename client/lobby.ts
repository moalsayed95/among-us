// The bar below the island: who we wait for, and the host's start button.
import { BIRDS, MIN_PLAYERS, type Snapshot } from "../shared/protocol.ts";

const text = document.querySelector<HTMLElement>("#lobby-text")!;
const button = document.querySelector<HTMLButtonElement>("#start")!;

/** Calls `onPress` with what the host wants: start in the lobby, end in a match. */
export function onHostButton(onPress: (type: "start" | "end") => void): void {
  button.addEventListener("click", () => {
    onPress(button.dataset.action === "end" ? "end" : "start");
    button.blur();
  });
}

export function showLobby(snapshot: Snapshot): void {
  const isHost = snapshot.host === snapshot.you;
  const inLobby = snapshot.phase === "lobby";
  const missing = MIN_PLAYERS - snapshot.players.length;
  const host = snapshot.players.find((player) => player.id === snapshot.host);

  // Hiding the button is only polite. The server checks who sent "start".
  button.hidden = !isHost;
  button.disabled = inLobby && missing > 0;
  button.dataset.action = inLobby ? "start" : "end";
  setText(button, inLobby ? "Start the match" : "End the match");

  if (!inLobby) setText(text, "");
  else if (missing > 0) setText(text, `Waiting for ${missing} more ${missing === 1 ? "bird" : "birds"}`);
  else if (isHost) setText(text, "Everyone is here");
  else setText(text, `${BIRDS[host?.bird ?? 0]} starts the match`);
  text.hidden = text.textContent === "";
}

function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}
