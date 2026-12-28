import type { Keys } from "../shared/protocol.ts";

// `event.code` is the key's position on the keyboard, not its letter, so WASD
// stays in the same place on a French or German layout.
const DIRECTIONS: Record<string, keyof Keys> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};

/** Calls `onChange` whenever the set of held directions changes. */
export function watchKeyboard(onChange: (keys: Keys) => void): void {
  const held = new Set<string>();
  let last = "";

  function update(): void {
    const keys: Keys = { up: false, down: false, left: false, right: false };
    for (const code of held) keys[DIRECTIONS[code]!] = true;

    // Holding a key makes the browser repeat keydown. Only report real changes.
    const now = JSON.stringify(keys);
    if (now === last) return;
    last = now;
    onChange(keys);
  }

  window.addEventListener("keydown", (event) => {
    if (!DIRECTIONS[event.code] || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    held.add(event.code);
    update();
  });
  window.addEventListener("keyup", (event) => {
    if (held.delete(event.code)) update();
  });
  // If you switch windows while holding a key, its keyup never arrives here.
  window.addEventListener("blur", () => {
    held.clear();
    update();
  });
}
