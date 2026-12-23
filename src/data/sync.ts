import { useSyncExternalStore } from 'react';
import { waitForPendingWrites } from 'firebase/firestore';
import { firebase } from '../lib/firebase';

let pending = 0;
let onRejected: (() => void) | undefined;
const listeners = new Set<() => void>();

function change(delta: number) {
  pending += delta;
  listeners.forEach((l) => l());
}

/**
 * Zählt Änderungen, die der Server noch nicht bestätigt hat. Bewusst ohne await zu verwenden:
 * Firestore zeigt die Änderung sofort lokal an und gleicht sie ab, sobald Internet da ist.
 */
export function track(write: Promise<unknown>) {
  change(1);
  write
    .catch((err: unknown) => {
      // Jemand anders hat den Artikel inzwischen gelöscht: Dann bleibt er gelöscht.
      if ((err as { code?: string }).code === 'not-found') return;
      console.error('Änderung abgewiesen', err);
      onRejected?.();
    })
    .finally(() => change(-1));
}

/** Nach einem Neustart: Änderungen von früher, die noch nicht abgeglichen sind. */
export function trackEarlierWrites() {
  track(waitForPendingWrites(firebase().db));
}

export function setRejectedHandler(handler: (() => void) | undefined) {
  onRejected = handler;
}

export function useHasPendingWrites(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pending > 0,
  );
}
