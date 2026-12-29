import { collection, doc, increment, setDoc, updateDoc, writeBatch, type WriteBatch } from 'firebase/firestore';
import type { CategoryId } from '../domain/categories';
import type { Entry } from '../domain/parse';
import { productKey, type Product } from '../domain/products';
import { firebase } from '../lib/firebase';
import { track } from './sync';
import type { Item, ItemFields, ShoppingList } from './types';

// Alles hier wirkt sofort und auch offline: nie auf den Server warten, Batches statt Transaktionen.

const CHUNK = 100;

const col = (familyId: string, name: 'lists' | 'items' | 'products') =>
  collection(firebase().db, 'families', familyId, name);

function inBatches<T>(entries: T[], write: (batch: WriteBatch, entry: T) => void) {
  for (let i = 0; i < entries.length; i += CHUNK) {
    const batch = writeBatch(firebase().db);
    entries.slice(i, i + CHUNK).forEach((e) => write(batch, e));
    track(batch.commit());
  }
}

const fields = ({ id: _id, ...rest }: Item): ItemFields => rest;

/** Liefert die IDs der neuen Artikel, in der Reihenfolge der Einträge. */
export function addItems(familyId: string, listId: string, entries: Entry[], by: { uid: string; name: string }): string[] {
  const now = Date.now();
  const refs = entries.map(() => doc(col(familyId, 'items')));
  inBatches(
    entries.map((e, i) => ({ ...e, ref: refs[i], createdAt: now + i })),
    (batch, { ref, name, qty, note = '', createdAt }) =>
      batch.set(ref, {
        listId,
        name,
        qty,
        note,
        addedBy: by.uid,
        addedByName: by.name,
        done: false,
        doneAt: null,
        createdAt,
      } satisfies ItemFields),
  );
  return refs.map((r) => r.id);
}

export function setDone(familyId: string, itemId: string, done: boolean) {
  track(updateDoc(doc(col(familyId, 'items'), itemId), { done, doneAt: done ? Date.now() : null }));
}

export function updateItem(familyId: string, itemId: string, changes: Partial<Pick<ItemFields, 'name' | 'qty' | 'note'>>) {
  track(updateDoc(doc(col(familyId, 'items'), itemId), changes));
}

export function deleteItems(familyId: string, items: Pick<Item, 'id'>[]) {
  inBatches(items, (batch, item) => batch.delete(doc(col(familyId, 'items'), item.id)));
}

export function restoreItems(familyId: string, items: Item[]) {
  inBatches(items, (batch, item) => batch.set(doc(col(familyId, 'items'), item.id), fields(item)));
}

/** Zählt gekaufte Artikel für die Vorschläge. Mit -1 wird das beim Rückgängigmachen zurückgenommen. */
function countPurchases(familyId: string, items: Item[], by: 1 | -1) {
  const lastAt = Date.now();
  const unique = new Map(items.map((i) => [productKey(i.name), i.name]));
  inBatches([...unique], (batch, [key, name]) =>
    batch.set(doc(col(familyId, 'products'), key), { name, count: increment(by), lastAt }, { merge: true }),
  );
}

export function finishShopping(familyId: string, done: Item[]) {
  deleteItems(familyId, done);
  countPurchases(familyId, done, 1);
}

export function undoFinishShopping(familyId: string, done: Item[]) {
  restoreItems(familyId, done);
  countPurchases(familyId, done, -1);
}

/** Nimmt Artikel aus den Vorschlägen. Eine gelernte Abteilung bleibt erhalten, sonst verschwindet der Eintrag ganz. */
export function forgetPurchases(familyId: string, products: Product[]) {
  inBatches(products, (batch, { key, name, category }) => {
    const ref = doc(col(familyId, 'products'), key);
    if (category) batch.set(ref, { name, count: 0 }, { merge: true });
    else batch.delete(ref);
  });
}

/** Zählt dazu, statt zu überschreiben: Inzwischen kann jemand eingekauft haben. */
export function restorePurchases(familyId: string, products: Product[]) {
  inBatches(products, (batch, { key, name, count }) =>
    batch.set(doc(col(familyId, 'products'), key), { name, count: increment(count) }, { merge: true }),
  );
}

/** Gilt für die ganze Familie und auch für künftige Artikel mit diesem Namen. */
export function learnCategory(familyId: string, name: string, category: CategoryId) {
  track(setDoc(doc(col(familyId, 'products'), productKey(name)), { name, category }, { merge: true }));
}

export function setCategoryOrder(familyId: string, categoryOrder: CategoryId[]) {
  track(updateDoc(doc(firebase().db, 'families', familyId), { categoryOrder }));
}

export function createList(familyId: string, name: string): string {
  const ref = doc(col(familyId, 'lists'));
  track(setDoc(ref, { name, createdAt: Date.now() }));
  return ref.id;
}

export function renameList(familyId: string, listId: string, name: string) {
  track(updateDoc(doc(col(familyId, 'lists'), listId), { name }));
}

export function deleteList(familyId: string, list: ShoppingList, items: Item[]) {
  deleteItems(familyId, items);
  inBatches([list], (batch, { id }) => batch.delete(doc(col(familyId, 'lists'), id)));
}

export function restoreList(familyId: string, { id, name, createdAt }: ShoppingList, items: Item[]) {
  track(setDoc(doc(col(familyId, 'lists'), id), { name, createdAt }));
  restoreItems(familyId, items);
}
