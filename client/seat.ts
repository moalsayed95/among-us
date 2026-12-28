// The secret of your seat. sessionStorage is made for this: it survives a reload,
// it ends with the tab, and every tab has its own, so two tabs are two birds.
// It is not in the link either, or an invitation would give your bird away.

export function mySeat(room: string): string | null {
  try {
    return sessionStorage.getItem(`seat:${room}`);
  } catch {
    return null; // Storage is switched off. The game works, but a reload is a new start.
  }
}

export function keepSeat(room: string, secret: string): void {
  try {
    sessionStorage.setItem(`seat:${room}`, secret);
  } catch {
    // See above.
  }
}
