import { memo, useEffect, useRef } from 'react';
import { Check, Pencil } from 'lucide-react';
import type { Item } from '../data/types';

interface Props {
  item: Item;
  addedBy: string;
  highlight: boolean;
  onToggle: (item: Item) => void;
  onEdit: (item: Item) => void;
}

export const ItemRow = memo(function ItemRow({ item, addedBy, highlight, onToggle, onEdit }: Props) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (highlight) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [highlight]);

  return (
    <li
      ref={ref}
      className={`flex items-center transition-colors ${highlight ? 'bg-amber-200 dark:bg-amber-900' : ''}`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        onClick={() => onToggle(item)}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left active:bg-stone-100 dark:active:bg-stone-800"
      >
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${
            item.done ? 'border-green-700 bg-green-700 text-white' : 'border-stone-400 dark:border-stone-500'
          }`}
        >
          {item.done && <Check size={20} strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-lg leading-snug break-words ${item.done ? 'muted line-through' : 'font-medium'}`}>
            {item.name}
          </span>
          {item.note && <span className="muted block break-words">{item.note}</span>}
          {addedBy && <span className="muted block text-xs">{addedBy}</span>}
        </span>
        {item.qty && <span className={`shrink-0 text-lg ${item.done ? 'muted' : 'font-semibold'}`}>{item.qty}</span>}
      </button>
      <button type="button" onClick={() => onEdit(item)} aria-label={`${item.name} bearbeiten`} className="btn-icon muted mr-1">
        <Pencil size={20} />
      </button>
    </li>
  );
});
