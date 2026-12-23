import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { generateCode } from '../domain/family-code';
import { firebase } from '../lib/firebase';
import { createList } from './actions';
import { clearSession, ensureSignedIn, rememberName, saveSession, setLeaving, type Session } from './session';
import { track } from './sync';

// Diese Schritte brauchen Internet und dürfen darum warten. Alles an den Listen steht in actions.ts.

const TIMEOUT_MS = 15_000;

export class UserError extends Error {}

const OFFLINE = 'Dafür braucht es Internet. Bitte prüfe die Verbindung und versuche es nochmals.';

async function online<T>(action: () => Promise<T>): Promise<T> {
  if (!navigator.onLine) throw new UserError(OFFLINE);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new UserError(OFFLINE)), TIMEOUT_MS);
  });
  try {
    return await Promise.race([action(), timeout]);
  } catch (err) {
    if (err instanceof UserError) throw err;
    console.error(err);
    const code = (err as { code?: string }).code ?? '';
    if (code === 'unavailable' || code === 'auth/network-request-failed') throw new UserError(OFFLINE);
    if (code === 'permission-denied') throw new UserError('Firebase hat den Zugriff abgelehnt. Bitte nochmals versuchen.');
    if (code === 'resource-exhausted') throw new UserError('Das Tageslimit ist erreicht. Morgen geht es wieder.');
    throw new UserError(`Das hat nicht geklappt. Bitte nochmals versuchen. ${code && `(${code})`}`);
  } finally {
    clearTimeout(timer);
  }
}

export function foundFamily(name: string): Promise<Session> {
  return online(async () => {
    const uid = await ensureSignedIn();
    const { db } = firebase();
    const code = generateCode();
    const family = doc(collection(db, 'families'));
    // Prüft zugleich, ob der Server erreichbar ist, bevor etwas geschrieben wird.
    await getDocFromServer(doc(db, 'codes', code));
    const now = Date.now();
    const batch = writeBatch(db);
    batch.set(family, { code, createdAt: now });
    batch.set(doc(db, 'codes', code), { familyId: family.id });
    batch.set(doc(family, 'members', uid), { name, code, joinedAt: now });
    await batch.commit();
    createList(family.id, 'Einkauf');
    const session = { uid, familyId: family.id };
    saveSession(session, name);
    return session;
  });
}

export function joinFamily(name: string, code: string): Promise<Session> {
  return online(async () => {
    const uid = await ensureSignedIn();
    const { db } = firebase();
    const entry = await getDocFromServer(doc(db, 'codes', code));
    if (!entry.exists()) {
      throw new UserError('Diesen Code gibt es nicht. Vielleicht wurde er erneuert: Frag jemanden aus der Familie nach dem aktuellen Code.');
    }
    const familyId = entry.data().familyId as string;
    await setDoc(doc(db, 'families', familyId, 'members', uid), { name, code, joinedAt: Date.now() });
    const session = { uid, familyId };
    saveSession(session, name);
    return session;
  });
}

/** Neuer Code, der alte wird ungültig. Mit removeUid wird im selben Schritt jemand entfernt. */
export function renewCode(familyId: string, removeUid?: string): Promise<void> {
  return online(async () => {
    const { db } = firebase();
    const family = doc(db, 'families', familyId);
    const oldCode = (await getDocFromServer(family)).data()?.code as string;
    const code = generateCode();
    const batch = writeBatch(db);
    batch.update(family, { code });
    batch.set(doc(db, 'codes', code), { familyId });
    batch.delete(doc(db, 'codes', oldCode));
    if (removeUid) batch.delete(doc(family, 'members', removeUid));
    await batch.commit();
  });
}

/** Löscht danach auch die Daten auf diesem Gerät. */
export function leaveFamily({ familyId, uid }: Session): Promise<void> {
  return online(async () => {
    const member = doc(firebase().db, 'families', familyId, 'members', uid);
    await getDocFromServer(member);
    setLeaving(true);
    try {
      await deleteDoc(member);
    } catch (err) {
      setLeaving(false);
      throw err;
    }
    await clearSession();
  });
}

export function renameMember({ familyId, uid }: Session, name: string) {
  rememberName(name);
  track(updateDoc(doc(firebase().db, 'families', familyId, 'members', uid), { name }));
}
