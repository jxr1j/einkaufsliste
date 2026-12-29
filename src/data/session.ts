import { signInAnonymously } from 'firebase/auth';
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore';
import { firebase } from '../lib/firebase';
import { forgetBarcodes } from './barcodes';

// Alle GitHub-Pages-Apps eines Kontos teilen sich den Speicher, darum das Präfix.
const PREFIX = 'einkaufsliste:';
const FAMILY = `${PREFIX}family`;
const NAME = `${PREFIX}name`;
const LIST = `${PREFIX}list`;
const NOTICE = `${PREFIX}notice`;

export interface Session {
  familyId: string;
  uid: string;
}

/** Läuft auch offline: Die Anmeldung liegt auf dem Gerät. */
export async function loadSession(): Promise<Session | null> {
  const { auth } = firebase();
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  const [savedUid, familyId] = (localStorage.getItem(FAMILY) ?? '').split('/');
  return uid && uid === savedUid && familyId ? { uid, familyId } : null;
}

export function saveSession({ uid, familyId }: Session, name: string) {
  localStorage.setItem(FAMILY, `${uid}/${familyId}`);
  localStorage.setItem(NAME, name);
}

export async function ensureSignedIn(): Promise<string> {
  const { auth } = firebase();
  await auth.authStateReady();
  return (auth.currentUser ?? (await signInAnonymously(auth)).user).uid;
}

let clearing = false;
let leaving = false;

/** Beim freiwilligen Verlassen soll die App nicht melden, man sei entfernt worden. */
export const setLeaving = (value: boolean) => {
  leaving = value;
};

/** Entfernt alle Familiendaten von diesem Gerät und startet neu. */
export async function clearSession() {
  if (clearing) return;
  clearing = true;
  localStorage.removeItem(FAMILY);
  localStorage.removeItem(LIST);
  forgetBarcodes();
  sessionStorage.setItem(
    NOTICE,
    leaving
      ? 'Du hast die Familie verlassen.'
      : 'Du bist nicht mehr in dieser Familie. Mit dem aktuellen Code kannst du wieder beitreten.',
  );
  const { db } = firebase();
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (err) {
    console.warn('Lokaler Speicher konnte nicht geleert werden', err);
  }
  location.reload();
}

export function takeNotice(): string | null {
  const notice = sessionStorage.getItem(NOTICE);
  sessionStorage.removeItem(NOTICE);
  return notice;
}

export const savedName = () => localStorage.getItem(NAME) ?? '';
export const rememberName = (name: string) => localStorage.setItem(NAME, name);
export const savedListId = () => localStorage.getItem(LIST);
export const rememberListId = (id: string) => localStorage.setItem(LIST, id);
