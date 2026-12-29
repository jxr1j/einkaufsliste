import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const CODE = 'K7MPX4RT9HWC';
const NEW_CODE = 'ABCDEFGH2345';
const OTHER_CODE = 'ZZZZYYYYXXXX';

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const guest = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

const member = (name: string, code = CODE) => ({ name, code, joinedAt: 1 });
const item = (over: object = {}) => ({
  listId: 'l1', name: 'Milch', qty: '2', note: '', addedBy: 'anna', addedByName: 'Anna', done: false, doneAt: null, createdAt: 1,
  ...over,
});

function found(db: Firestore, uid: string, familyId: string, code: string) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'families', familyId), { code, createdAt: 1 });
  batch.set(doc(db, 'codes', code), { familyId });
  batch.set(doc(db, 'families', familyId, 'members', uid), member(uid, code));
  return batch.commit();
}

function rotate(db: Firestore, familyId: string, from: string, to: string, removeUid?: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'families', familyId), { code: to });
  batch.set(doc(db, 'codes', to), { familyId });
  batch.delete(doc(db, 'codes', from));
  if (removeUid) batch.delete(doc(db, 'families', familyId, 'members', removeUid));
  return batch.commit();
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-einkaufsliste',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());

// Familie f1 mit Anna und Ben, Familie f2 mit Fremd
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'families/f1'), { code: CODE, createdAt: 1 });
    await setDoc(doc(db, 'codes', CODE), { familyId: 'f1' });
    await setDoc(doc(db, 'families/f1/members/anna'), member('Anna'));
    await setDoc(doc(db, 'families/f1/members/ben'), member('Ben'));
    await setDoc(doc(db, 'families/f1/lists/l1'), { name: 'Migros', createdAt: 1 });
    await setDoc(doc(db, 'families/f1/items/i1'), item());
    await setDoc(doc(db, 'families/f1/products/milch'), { name: 'Milch', count: 1, lastAt: 1 });
    await setDoc(doc(db, 'families/f2'), { code: OTHER_CODE, createdAt: 1 });
    await setDoc(doc(db, 'codes', OTHER_CODE), { familyId: 'f2' });
    await setDoc(doc(db, 'families/f2/members/fremd'), member('Fremd', OTHER_CODE));
  });
});

describe('Familie gründen', () => {
  it('geht mit Familie, Code und eigenem Mitglied in einem Batch', async () => {
    await assertSucceeds(found(as('neu'), 'neu', 'f3', NEW_CODE));
  });
  it('geht nicht ohne Anmeldung', async () => {
    await assertFails(found(guest(), 'neu', 'f3', NEW_CODE));
  });
  it('geht nicht mit dem Code einer anderen Familie', async () => {
    await assertFails(found(as('neu'), 'neu', 'f3', CODE));
  });
  it('geht nicht mit zu kurzem oder verwechselbarem Code', async () => {
    await assertFails(found(as('neu'), 'neu', 'f3', 'ABC'));
    await assertFails(found(as('neu'), 'neu', 'f3', 'ABCDEFGH234O'));
  });
  it('geht nicht ohne Mitglied oder ohne Code-Eintrag', async () => {
    const db = as('neu');
    await assertFails(setDoc(doc(db, 'families/f3'), { code: NEW_CODE, createdAt: 1 }));
    await assertFails(setDoc(doc(db, 'codes', NEW_CODE), { familyId: 'f3' }));
  });
  it('kann keine bestehende Familie überschreiben', async () => {
    await assertFails(found(as('neu'), 'neu', 'f1', NEW_CODE));
  });
});

describe('Beitreten', () => {
  it('geht mit gültigem Code', async () => {
    const db = as('carla');
    const snap = await assertSucceeds(getDoc(doc(db, 'codes', CODE)));
    expect(snap.data()).toEqual({ familyId: 'f1' });
    await assertSucceeds(setDoc(doc(db, 'families/f1/members/carla'), member('Carla')));
    await assertSucceeds(getDocs(collection(db, 'families/f1/items')));
  });
  it('geht nicht ohne, mit falschem oder mit fremdem Code', async () => {
    const ref = doc(as('carla'), 'families/f1/members/carla');
    await assertFails(setDoc(ref, { name: 'Carla', joinedAt: 1 }));
    await assertFails(setDoc(ref, member('Carla', NEW_CODE)));
    await assertFails(setDoc(ref, member('Carla', OTHER_CODE)));
  });
  it('geht nicht für jemand anderen und nicht ohne Anmeldung', async () => {
    await assertFails(setDoc(doc(as('carla'), 'families/f1/members/dora'), member('Dora')));
    await assertFails(setDoc(doc(guest(), 'families/f1/members/carla'), member('Carla')));
    await assertFails(getDoc(doc(guest(), 'codes', CODE)));
  });
  it('geht nicht mit leerem Namen oder zusätzlichen Feldern', async () => {
    const ref = doc(as('carla'), 'families/f1/members/carla');
    await assertFails(setDoc(ref, member('')));
    await assertFails(setDoc(ref, { ...member('Carla'), admin: true }));
  });
});

describe('Nichts ist auflistbar', () => {
  it('weder Codes noch Familien, auch nicht für Mitglieder', async () => {
    const db = as('anna');
    await assertFails(getDocs(collection(db, 'codes')));
    await assertFails(getDocs(query(collection(db, 'codes'), where('familyId', '==', 'f1'))));
    await assertFails(getDocs(collection(db, 'families')));
    await assertFails(getDocs(collectionGroup(db, 'items')));
    await assertFails(getDocs(collectionGroup(db, 'members')));
  });
  it('alles ausserhalb ist gesperrt', async () => {
    await assertFails(getDoc(doc(as('anna'), 'status/ping')));
    await assertFails(setDoc(doc(as('anna'), 'irgendwas/x'), { a: 1 }));
    await assertFails(setDoc(doc(as('anna'), 'families/f1/anderes/x'), { a: 1 }));
  });
});

describe('Daten der Familie', () => {
  it('Mitglieder dürfen lesen und ändern', async () => {
    const db = as('ben');
    await assertSucceeds(getDoc(doc(db, 'families/f1')));
    for (const name of ['members', 'lists', 'items', 'products']) {
      await assertSucceeds(getDocs(collection(db, 'families/f1', name)));
    }
    await assertSucceeds(setDoc(doc(db, 'families/f1/items/i2'), item({ addedBy: 'ben' })));
    await assertSucceeds(updateDoc(doc(db, 'families/f1/items/i1'), { done: true, doneAt: 5 }));
    await assertSucceeds(deleteDoc(doc(db, 'families/f1/items/i1')));
    await assertSucceeds(setDoc(doc(db, 'families/f1/lists/l2'), { name: 'Coop', createdAt: 1 }));
    await assertSucceeds(updateDoc(doc(db, 'families/f1/lists/l2'), { name: 'Coop City' }));
    await assertSucceeds(deleteDoc(doc(db, 'families/f1/lists/l2')));
    await assertSucceeds(updateDoc(doc(db, 'families/f1'), { categoryOrder: ['bread', 'dairy'] }));
    await assertSucceeds(
      setDoc(doc(db, 'families/f1/products/brot'), { name: 'Brot', count: increment(1), lastAt: 2 }, { merge: true }),
    );
    await assertSucceeds(setDoc(doc(db, 'families/f1/products/milch'), { name: 'Milch', category: 'drinks' }, { merge: true }));
    await assertSucceeds(setDoc(doc(db, 'families/f1/products/milch'), { name: 'Milch', count: 0 }, { merge: true }));
  });

  it.each([['fremd'], [null]])('Nicht-Mitglieder (%s) dürfen nichts', async (uid) => {
    const db = uid ? as(uid) : guest();
    await assertFails(getDoc(doc(db, 'families/f1')));
    await assertFails(getDoc(doc(db, 'families/f1/members/anna')));
    for (const name of ['members', 'lists', 'items', 'products']) {
      await assertFails(getDocs(collection(db, 'families/f1', name)));
    }
    await assertFails(setDoc(doc(db, 'families/f1/items/i2'), item()));
    await assertFails(updateDoc(doc(db, 'families/f1/items/i1'), { done: true }));
    await assertFails(deleteDoc(doc(db, 'families/f1/items/i1')));
    await assertFails(setDoc(doc(db, 'families/f1/lists/l2'), { name: 'X', createdAt: 1 }));
    await assertFails(deleteDoc(doc(db, 'families/f1/lists/l1')));
    await assertFails(setDoc(doc(db, 'families/f1/products/x'), { name: 'X', count: 1 }));
    await assertFails(updateDoc(doc(db, 'families/f1'), { categoryOrder: [] }));
    await assertFails(deleteDoc(doc(db, 'families/f1/members/anna')));
  });

  it('ungültige Artikel werden abgewiesen', async () => {
    const ref = doc(as('anna'), 'families/f1/items/i2');
    await assertFails(setDoc(ref, item({ name: '' })));
    await assertFails(setDoc(ref, item({ name: 'x'.repeat(81) })));
    await assertFails(setDoc(ref, item({ note: 'x'.repeat(201) })));
    await assertFails(setDoc(ref, item({ done: 'ja' })));
    await assertFails(setDoc(ref, item({ extra: 1 })));
  });

  it('ein grosser Batch bleibt innerhalb der Limits der Regeln', async () => {
    const db = as('anna');
    const batch = writeBatch(db);
    for (let i = 0; i < 200; i++) {
      batch.set(doc(db, `families/f1/items/n${i}`), item());
      batch.set(doc(db, `families/f1/products/p${i}`), { name: 'P', count: increment(1), lastAt: 1 }, { merge: true });
    }
    await assertSucceeds(batch.commit());
  });
});

describe('Code erneuern und Mitglieder entfernen', () => {
  it('nach dem Erneuern ist der alte Code ungültig, der neue gilt', async () => {
    await assertSucceeds(rotate(as('anna'), 'f1', CODE, NEW_CODE));
    const db = as('carla');
    expect((await getDoc(doc(db, 'codes', CODE))).exists()).toBe(false);
    await assertFails(setDoc(doc(db, 'families/f1/members/carla'), member('Carla', CODE)));
    await assertSucceeds(setDoc(doc(db, 'families/f1/members/carla'), member('Carla', NEW_CODE)));
    // bestehende Mitglieder bleiben drin und können ihren Namen ändern
    await assertSucceeds(getDoc(doc(as('ben'), 'families/f1')));
    await assertSucceeds(updateDoc(doc(as('ben'), 'families/f1/members/ben'), { name: 'Benno' }));
  });
  it('der alte Code darf nicht stehen bleiben', async () => {
    const db = as('anna');
    const batch = writeBatch(db);
    batch.update(doc(db, 'families/f1'), { code: NEW_CODE });
    batch.set(doc(db, 'codes', NEW_CODE), { familyId: 'f1' });
    await assertFails(batch.commit());
  });
  it('der gültige Code lässt sich nicht einzeln löschen oder umbiegen', async () => {
    await assertFails(deleteDoc(doc(as('anna'), 'codes', CODE)));
    await assertFails(setDoc(doc(as('fremd'), 'codes', CODE), { familyId: 'f2' }));
  });
  it('Fremde können den Code nicht erneuern', async () => {
    await assertFails(rotate(as('fremd'), 'f1', CODE, NEW_CODE));
  });
  it('Entfernen geht nur zusammen mit einem neuen Code', async () => {
    await assertFails(deleteDoc(doc(as('anna'), 'families/f1/members/ben')));
    await assertSucceeds(rotate(as('anna'), 'f1', CODE, NEW_CODE, 'ben'));
  });
  it('Entfernte sehen nichts mehr, erfahren es aber und kommen mit dem alten Code nicht zurück', async () => {
    await rotate(as('anna'), 'f1', CODE, NEW_CODE, 'ben');
    const db = as('ben');
    await assertFails(getDocs(collection(db, 'families/f1/items')));
    await assertFails(setDoc(doc(db, 'families/f1/items/i9'), item()));
    const own = await assertSucceeds(getDoc(doc(db, 'families/f1/members/ben')));
    expect(own.exists()).toBe(false);
    await assertFails(setDoc(doc(db, 'families/f1/members/ben'), member('Ben', CODE)));
  });
  it('man kann die Familie selbst verlassen und den Namen anderer nicht ändern', async () => {
    await assertFails(updateDoc(doc(as('anna'), 'families/f1/members/ben'), { name: 'Doofi' }));
    await assertSucceeds(deleteDoc(doc(as('ben'), 'families/f1/members/ben')));
  });
  it('die Familie selbst kann niemand löschen', async () => {
    await assertFails(deleteDoc(doc(as('anna'), 'families/f1')));
  });
});
