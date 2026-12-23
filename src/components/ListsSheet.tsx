import { useState, type FormEvent } from 'react';
import { Check, Pencil } from 'lucide-react';
import { createList, renameList } from '../data/actions';
import type { ShoppingList } from '../data/types';
import type { FamilyData } from '../data/useFamilyData';
import { Sheet } from './Sheet';

const MAX_LIST_NAME = 40;

interface Props {
  familyId: string;
  data: FamilyData;
  currentId: string | undefined;
  onSelect: (id: string) => void;
  onDelete: (list: ShoppingList) => void;
  onClose: () => void;
}

export function ListsSheet({ familyId, data, currentId, onSelect, onDelete, onClose }: Props) {
  const [editing, setEditing] = useState<ShoppingList | null>(null);
  const [name, setName] = useState('');

  const openCount = (id: string) => data.items.filter((i) => i.listId === id && !i.done).length;

  const submitNew = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSelect(createList(familyId, name.trim()));
    onClose();
  };

  const submitRename = (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !name.trim()) return;
    if (name.trim() !== editing.name) renameList(familyId, editing.id, name.trim());
    setEditing(null);
    setName('');
  };

  if (editing) {
    return (
      <Sheet title="Liste bearbeiten" onClose={onClose}>
        <form onSubmit={submitRename} className="space-y-4">
          <label className="block space-y-1">
            <span className="font-medium">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_LIST_NAME} enterKeyHint="done" className="field" />
          </label>
          <button type="submit" disabled={!name.trim()} className="btn-primary">
            Speichern
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            onDelete(editing);
            onClose();
          }}
          className="btn-danger"
        >
          Liste löschen
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Listen" onClose={onClose}>
      <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white dark:divide-stone-800 dark:bg-stone-900">
        {data.lists.map((list) => (
          <li key={list.id} className="flex items-center">
            <button
              type="button"
              aria-current={list.id === currentId}
              onClick={() => {
                onSelect(list.id);
                onClose();
              }}
              className="flex min-h-16 min-w-0 flex-1 items-center gap-3 pl-4 text-left active:bg-stone-100 dark:active:bg-stone-800"
            >
              <Check className={`shrink-0 text-green-700 dark:text-green-400 ${list.id === currentId ? '' : 'invisible'}`} />
              <span className="min-w-0 flex-1 text-lg font-medium break-words">{list.name}</span>
              <span className="muted shrink-0">{openCount(list.id) || ''}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(list);
                setName(list.name);
              }}
              aria-label={`${list.name} bearbeiten`}
              className="btn-icon muted mr-1"
            >
              <Pencil size={20} />
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={submitNew} className="space-y-3">
        <label className="block space-y-1">
          <span className="font-medium">Neue Liste</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_LIST_NAME}
            placeholder="z. B. Migros, Coop, Baumarkt"
            enterKeyHint="done"
            className="field"
          />
        </label>
        <button type="submit" disabled={!name.trim()} className="btn-secondary">
          Liste anlegen
        </button>
      </form>
    </Sheet>
  );
}
