import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocFromServer,
  onSnapshot,
  type DocumentData,
  type QuerySnapshot,
} from 'firebase/firestore';
import { resolveOrder, type CategoryId } from '../domain/categories';
import type { Product } from '../domain/products';
import { firebase } from '../lib/firebase';
import { clearSession, type Session } from './session';
import type { Family, Item, Member, ShoppingList } from './types';

export interface FamilyData {
  family: Family | null;
  members: Member[];
  lists: ShoppingList[];
  items: Item[];
  products: Map<string, Product>;
  categoryOrder: CategoryId[];
}

export interface FamilyState {
  /** null, bis die Listen das erste Mal da sind (aus dem Gerätespeicher oder vom Server) */
  data: FamilyData | null;
  offline: boolean;
  failed: boolean;
}

const read = <T>(snap: QuerySnapshot, map: (id: string, d: DocumentData) => T): T[] =>
  snap.docs.map((d) => map(d.id, d.data()));

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

export function useFamilyData({ familyId, uid }: Session): FamilyState {
  const [family, setFamily] = useState<Family | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [lists, setLists] = useState<ShoppingList[] | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [failed, setFailed] = useState(false);
  const online = useOnline();

  useEffect(() => {
    const { db } = firebase();
    const root = doc(db, 'families', familyId);
    const own = doc(root, 'members', uid);
    let active = true;
    let stops: (() => void)[] = [];
    const stop = () => {
      active = false;
      stops.forEach((unsubscribe) => unsubscribe());
      stops = [];
    };

    // Wurde man entfernt, brechen die Abfragen ab. Der eigene Eintrag bleibt prüfbar.
    const fail = (err: Error) => {
      if (!active) return;
      console.error(err);
      // Zuerst alle Abos beenden: Solange eines auf den eigenen Eintrag läuft, käme dessen alter Stand zurück.
      stop();
      getDocFromServer(own).then(
        (snap) => (snap.exists() ? setFailed(true) : clearSession()),
        () => setFailed(true),
      );
    };

    stops = [
      onSnapshot(
        own,
        { includeMetadataChanges: true },
        (snap) => {
          if (active && !snap.exists() && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
            stop();
            void clearSession();
          }
        },
        fail,
      ),
      onSnapshot(root, (snap) => snap.exists() && setFamily(snap.data() as Family), fail),
      onSnapshot(
        collection(root, 'members'),
        (snap) =>
          setMembers(
            read(snap, (id, d) => ({ uid: id, name: d.name, joinedAt: d.joinedAt })).sort((a, b) => a.joinedAt - b.joinedAt),
          ),
        fail,
      ),
      onSnapshot(
        collection(root, 'lists'),
        (snap) =>
          setLists(
            read(snap, (id, d) => ({ id, name: d.name, createdAt: d.createdAt })).sort((a, b) => a.createdAt - b.createdAt),
          ),
        fail,
      ),
      onSnapshot(
        collection(root, 'items'),
        { includeMetadataChanges: true },
        (snap) => {
          setFromCache(snap.metadata.fromCache);
          setItems(read(snap, (id, d) => ({ id, ...d }) as Item));
        },
        fail,
      ),
      onSnapshot(
        collection(root, 'products'),
        (snap) =>
          setProducts(read(snap, (key, d) => ({ key, name: d.name, count: d.count ?? 0, category: d.category }))),
        fail,
      ),
    ];
    return stop;
  }, [familyId, uid]);

  const data = useMemo<FamilyData | null>(
    () =>
      lists && items && products
        ? {
            family,
            members,
            lists,
            items,
            products: new Map(products.map((p) => [p.key, p])),
            categoryOrder: resolveOrder(family?.categoryOrder),
          }
        : null,
    [family, members, lists, items, products],
  );

  return { data, offline: !online || fromCache, failed };
}
