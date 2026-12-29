import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Settings } from 'lucide-react';
import {
  addItems,
  createList,
  deleteItems,
  deleteList,
  finishShopping,
  restoreItems,
  restoreList,
  setDone,
  undoFinishShopping,
  updateItem,
} from '../data/actions';
import { rememberListId, savedListId, type Session } from '../data/session';
import type { Item, ShoppingList } from '../data/types';
import type { FamilyData } from '../data/useFamilyData';
import { categoryLabel } from '../domain/categories';
import { parseEntries, type Entry } from '../domain/parse';
import { categoryOf, productKey } from '../domain/products';
import { parseSpoken } from '../domain/spoken';
import { AddBar } from './AddBar';
import { EditItemSheet } from './EditItemSheet';
import { ItemRow } from './ItemRow';
import { ListsSheet } from './ListsSheet';
import { ScanSheet } from './ScanSheet';
import { SyncStatus } from './SyncStatus';
import { ToastSlot, useToast } from './Toast';

interface Props {
  session: Session;
  data: FamilyData;
  offline: boolean;
  onOpenSettings: () => void;
}

const LIST_CLASS =
  'divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900';

export function ListScreen({ session, data, offline, onOpenSettings }: Props) {
  const { familyId, uid } = session;
  const [selectedId, setSelectedId] = useState(savedListId);
  const [listsOpen, setListsOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const toast = useToast();

  const list = data.lists.find((l) => l.id === selectedId) ?? data.lists[0];
  const listId = list?.id;
  const names = useMemo(() => new Map(data.members.map((m) => [m.uid, m.name])), [data.members]);

  const { open, done, openKeys } = useMemo(() => {
    const own = data.items.filter((i) => i.listId === listId);
    const openItems = own.filter((i) => !i.done).sort((a, b) => a.createdAt - b.createdAt);
    return {
      open: openItems,
      done: own.filter((i) => i.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
      openKeys: new Set(openItems.map((i) => productKey(i.name))),
    };
  }, [data.items, listId]);

  const groups = useMemo(
    () =>
      data.categoryOrder
        .map((id) => ({ id, items: open.filter((i) => categoryOf(i.name, data.products) === id) }))
        .filter((g) => g.items.length > 0),
    [data.categoryOrder, data.products, open],
  );

  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 2000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  const select = (id: string) => {
    setSelectedId(id);
    rememberListId(id);
  };

  const add = (entries: Entry[]) => {
    if (!listId) return [];
    const seen = new Set(openKeys);
    const fresh: Entry[] = [];
    const duplicates: Entry[] = [];
    for (const entry of entries) {
      const key = productKey(entry.name);
      (seen.has(key) ? duplicates : fresh).push(entry);
      seen.add(key);
    }
    const ids = fresh.length ? addItems(familyId, listId, fresh, { uid, name: names.get(uid) ?? '' }) : [];
    if (!duplicates.length) return ids;

    const [first] = duplicates;
    const existing = open.find((i) => productKey(i.name) === productKey(first.name));
    setHighlightId(existing?.id ?? null);
    if (duplicates.length > 1) {
      toast(`Schon auf der Liste: ${duplicates.map((d) => d.name).join(', ')}`);
    } else if (existing && first.qty && first.qty !== existing.qty) {
      toast(`«${existing.name}» steht schon auf der Liste.`, {
        label: `Menge auf ${first.qty}`,
        run: () => updateItem(familyId, existing.id, { qty: first.qty }),
      });
    } else {
      toast(`«${first.name}» steht schon auf der Liste.`);
    }
    return ids;
  };

  /** Beim Diktieren kann etwas falsch ankommen, darum sagt die App, was sie verstanden hat. */
  const addDictated = (text: string) => {
    const entries = parseSpoken(text);
    const ids = add(entries);
    if (ids.length === 0 || ids.length < entries.length) return; // `add` hat schon etwas gemeldet
    toast(`Hinzugefügt: ${entries.map((e) => `${e.qty} ${e.name}`.trim()).join(', ')}`, {
      label: 'Rückgängig',
      run: () => deleteItems(familyId, ids.map((id) => ({ id }))),
    });
  };

  const addScanned = (entry: Entry) => {
    const existing = open.find((i) => productKey(i.name) === productKey(entry.name));
    if (existing) return { id: existing.id, existed: true };
    const [id] = addItems(familyId, listId!, [entry], { uid, name: names.get(uid) ?? '' });
    return { id, existed: false };
  };

  const toggle = useCallback((item: Item) => setDone(familyId, item.id, !item.done), [familyId]);
  const edit = useCallback((item: Item) => setEditId(item.id), []);

  const remove = (item: Item) => {
    deleteItems(familyId, [item]);
    toast(`«${item.name}» gelöscht.`, { label: 'Rückgängig', run: () => restoreItems(familyId, [item]) });
  };

  const finish = () => {
    const bought = done;
    finishShopping(familyId, bought);
    toast(`Einkauf abgeschlossen, ${bought.length} Artikel entfernt.`, {
      label: 'Rückgängig',
      run: () => undoFinishShopping(familyId, bought),
    });
  };

  const removeList = (target: ShoppingList) => {
    const items = data.items.filter((i) => i.listId === target.id);
    deleteList(familyId, target, items);
    toast(`Liste «${target.name}» gelöscht.`, {
      label: 'Rückgängig',
      run: () => {
        restoreList(familyId, target, items);
        select(target.id);
      },
    });
  };

  const editItem = data.items.find((i) => i.id === editId);
  const row = (item: Item) => (
    <ItemRow
      key={item.id}
      item={item}
      addedBy={names.get(item.addedBy) ?? item.addedByName}
      highlight={item.id === highlightId}
      onToggle={toggle}
      onEdit={edit}
    />
  );
  // Im Baumarkt landet alles unter "Sonstiges": Dann hilft der Titel niemandem.
  const showLabels = !(groups.length === 1 && groups[0].id === 'other');

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col">
      <header className="pt-safe">
        <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
          <h1 className="min-w-0">
            <button
              type="button"
              onClick={() => setListsOpen(true)}
              aria-label={`Liste ${list?.name ?? ''}, andere Liste wählen`}
              className="flex min-h-12 max-w-full items-center gap-1 rounded-xl text-2xl font-bold active:opacity-60"
            >
              <span className="truncate">{list?.name ?? 'Listen'}</span>
              <ChevronDown className="shrink-0" />
            </button>
          </h1>
          <button type="button" onClick={onOpenSettings} aria-label="Einstellungen" className="btn-icon">
            <Settings />
          </button>
        </div>
        <SyncStatus offline={offline} />
      </header>

      <main className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 pt-1 pb-6">
        {!list && (
          <div className="space-y-4 px-4 pt-16 text-center">
            <p className="text-xl font-semibold">Noch keine Liste da</p>
            <button type="button" onClick={() => select(createList(familyId, 'Einkauf'))} className="btn-primary">
              Liste anlegen
            </button>
          </div>
        )}
        {list && open.length === 0 && (
          <div className="px-4 pt-10 pb-4 text-center">
            <p className="text-xl font-semibold">{done.length ? 'Alles im Wagen!' : 'Die Liste ist leer'}</p>
            {!done.length && <p className="muted mt-1">Tippe unten ein, was ihr braucht. Zum Beispiel: 2 Milch, Brot, Eier</p>}
          </div>
        )}
        {groups.map((group) => (
          <section key={group.id} aria-label={categoryLabel(group.id)}>
            {showLabels && (
              <h2 className="px-1 pb-1.5 text-sm font-semibold text-green-800 dark:text-green-400">{categoryLabel(group.id)}</h2>
            )}
            <ul className={LIST_CLASS}>{group.items.map(row)}</ul>
          </section>
        ))}
        {done.length > 0 && (
          <section aria-label="Im Wagen">
            <h2 className="muted px-1 pb-1.5 text-sm font-semibold">Im Wagen ({done.length})</h2>
            <ul className={LIST_CLASS}>{done.map(row)}</ul>
            <button type="button" onClick={finish} className="btn-secondary mt-3">
              Einkauf abschliessen
            </button>
          </section>
        )}
      </main>

      <ToastSlot />
      {list && (
        <AddBar
          products={data.products}
          openKeys={openKeys}
          onAdd={(text) => add(parseEntries(text))}
          onScan={() => setScanOpen(true)}
          onDictated={addDictated}
        />
      )}

      {scanOpen && list && (
        <ScanSheet
          items={open}
          paused={!!editItem}
          onAdd={addScanned}
          onQty={(item, qty) => updateItem(familyId, item.id, { qty })}
          onEdit={edit}
          onRemove={remove}
          onClose={() => setScanOpen(false)}
        />
      )}
      {listsOpen && (
        <ListsSheet
          familyId={familyId}
          data={data}
          currentId={listId}
          onSelect={select}
          onDelete={removeList}
          onClose={() => setListsOpen(false)}
        />
      )}
      {editItem && (
        <EditItemSheet
          key={editItem.id}
          familyId={familyId}
          item={editItem}
          data={data}
          onDelete={remove}
          onClose={() => setEditId(null)}
        />
      )}
    </div>
  );
}
