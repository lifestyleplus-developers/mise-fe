import type { Href } from 'expo-router';

/**
 * A tapped push, kept until the signed-in shell can open it (NTF-01
 * `signedOut`: a tap before sign-in opens after it). Sign-out drops it, so it
 * cannot open for the next person.
 */
export type Tap = {
  target: Href;
  /** The push gave a new role: fetch `me` again before opening. */
  refreshMe: boolean;
};

let pending: Tap | null = null;
const listeners = new Set<() => void>();

export function offerTap(target: Href, refreshMe = false): void {
  pending = { target, refreshMe };
  for (const listener of listeners) listener();
}

export function takeTap(): Tap | null {
  const tap = pending;
  pending = null;
  return tap;
}

export function dropTap(): void {
  pending = null;
}

/** Called when a tap is offered; the returned function unsubscribes. */
export function onTapOffered(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
