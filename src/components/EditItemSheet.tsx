import { useState, type FormEvent } from 'react';
import { learnCategory, updateItem } from '../data/actions';
import type { Item } from '../data/types';
import type { FamilyData } from '../data/useFamilyData';
import { categoryLabel, type CategoryId } from '../domain/categories';
import { MAX_NAME, MAX_QTY } from '../domain/parse';
import { categoryOf, productKey } from '../domain/products';
import { Sheet } from './Sheet';

interface Props {
  familyId: string;
  item: Item;
  data: FamilyData;
  onDelete: (item: Item) => void;
  onClose: () => void;
}

export function EditItemSheet({ familyId, item, data, onDelete, onClose }: Props) {
  const [name, setName] = useState(item.name);
  const [qty, setQty] = useState(item.qty);
  const [note, setNote] = useState(item.note);
  const [chosen, setChosen] = useState<CategoryId | null>(null);
  const automatic = categoryOf(name, data.products);

  const key = productKey(name);
  const duplicate =
    !item.done && data.items.some((i) => i.id !== item.id && i.listId === item.listId && !i.done && productKey(i.name) === key);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!key || duplicate) return;
    const next = { name: name.trim(), qty: qty.trim(), note: note.trim() };
    if (next.name !== item.name || next.qty !== item.qty || next.note !== item.note) updateItem(familyId, item.id, next);
    if (chosen && chosen !== automatic) learnCategory(familyId, next.name, chosen);
    onClose();
  };

  return (
    <Sheet title="Artikel bearbeiten" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <label className="block space-y-1">
          <span className="font-medium">Artikel</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} enterKeyHint="done" className="field" />
        </label>
        {duplicate && (
          <p role="alert" className="font-medium text-red-700 dark:text-red-300">
            «{name.trim()}» steht schon auf der Liste.
          </p>
        )}
        <label className="block space-y-1">
          <span className="font-medium">Menge</span>
          <input
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            maxLength={MAX_QTY}
            placeholder="z. B. 2 oder 500 g"
            enterKeyHint="done"
            className="field"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Notiz</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="z. B. die laktosefreie"
            enterKeyHint="done"
            className="field"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Abteilung</span>
          <select value={chosen ?? automatic} onChange={(e) => setChosen(e.target.value as CategoryId)} className="field">
            {data.categoryOrder.map((id) => (
              <option key={id} value={id}>
                {categoryLabel(id)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={!key || duplicate} className="btn-primary">
          Speichern
        </button>
      </form>
      <button
        type="button"
        onClick={() => {
          onDelete(item);
          onClose();
        }}
        className="btn-danger"
      >
        Löschen
      </button>
    </Sheet>
  );
}
