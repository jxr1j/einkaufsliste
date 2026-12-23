import { FirebaseError } from 'firebase/app';
import { signInAnonymously } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { statusFromError, type ConnectionStatus } from './connection-status';
import { firebase, isConfigured } from './firebase';

export interface ConnectionResult {
  status: ConnectionStatus;
  code?: string;
}

const TIMEOUT_MS = 15_000;

async function run(): Promise<ConnectionResult> {
  try {
    const { auth, db } = firebase();
    await auth.authStateReady();
    if (!auth.currentUser) await signInAnonymously(auth);
    await getDocFromServer(doc(db, 'status', 'ping'));
    return { status: 'connected' };
  } catch (err) {
    const code = err instanceof FirebaseError ? err.code : String(err);
    return { status: statusFromError(code), code };
  }
}

/** Nur für Etappe 1: prüft, ob Anmeldung und Datenbank eingerichtet sind. */
export async function checkConnection(): Promise<ConnectionResult> {
  if (!isConfigured) return { status: 'not-configured' };
  if (!navigator.onLine) return { status: 'offline' };
  const timeout = new Promise<ConnectionResult>((resolve) =>
    setTimeout(() => resolve({ status: 'error', code: 'timeout' }), TIMEOUT_MS),
  );
  return Promise.race([run(), timeout]);
}
