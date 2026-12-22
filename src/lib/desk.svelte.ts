// Whether the card (card.ts) is up on the monitor. Kept outside the run's save on
// purpose: a player who has finished with it, or taken it down, does not get it again on
// the next run. It carries nothing about the batch, so the 16:00 wipe has no claim on it.
const KEY = 'site41b.card';

function stored(): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY) === 'down';
  } catch {
    return false;
  }
}

export const card = $state<{ down: boolean }>({ down: stored() });

/** Take the card down (remembered on this machine) or put it back up. */
export function setCardDown(down: boolean): void {
  card.down = down;
  try {
    if (down) globalThis.localStorage?.setItem(KEY, 'down');
    else globalThis.localStorage?.removeItem(KEY);
  } catch {
    /* no storage: it comes back next time */
  }
}
