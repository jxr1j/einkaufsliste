import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { firebaseConfig } from '../firebase-config';

const useEmulator = import.meta.env.MODE === 'emulator';

export const isConfigured = useEmulator || Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

function init() {
  const app = initializeApp(
    useEmulator ? { apiKey: 'demo', projectId: 'demo-einkaufsliste', appId: 'demo' } : firebaseConfig,
  );
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  return { auth, db };
}

let instance: ReturnType<typeof init> | undefined;

/** Erst beim ersten Gebrauch starten, damit die App auch ohne Konfiguration etwas anzeigen kann. */
export function firebase() {
  return (instance ??= init());
}
