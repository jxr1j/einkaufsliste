import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { frequentProducts, type Product } from '../domain/products';

interface Props {
  products: ReadonlyMap<string, Product>;
  onRemove: (product: Product) => void;
  onReset: () => void;
}

const FIRST = 8;
const NONE: ReadonlySet<string> = new Set();

export function FrequentItems({ products, onRemove, onReset }: Props) {
  const [all, setAll] = useState(false);
  const items = useMemo(() => frequentProducts(products.values(), NONE, Infinity), [products]);
  const shown = all ? items : items.slice(0, FIRST);

  return (
    <section className="card">
      <h2 className="text-lg font-semibold">Häufig gekauft</h2>
      <p className="muted">
        {items.length
          ? 'Diese Artikel schlägt die App vor. Gilt für die ganze Familie.'
          : 'Noch nichts da. Nach dem ersten abgeschlossenen Einkauf erscheinen hier eure Artikel.'}
      </p>
      {items.length > 0 && (
        <>
          <ul aria-label="Häufig gekaufte Artikel" className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
            {shown.map((p) => (
              <li key={p.key} className="flex min-h-14 items-center gap-2">
                <span className="min-w-0 flex-1 py-2 text-lg break-words">
                  {p.name}
                  <span className="muted block text-sm">{p.count}-mal gekauft</span>
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(p)}
                  aria-label={`${p.name} aus den Vorschlägen löschen`}
                  className="btn-icon text-red-700 dark:text-red-300"
                >
                  <Trash2 size={22} />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-3">
            {items.length > FIRST && (
              <button type="button" onClick={() => setAll(!all)} className="btn-secondary">
                {all ? 'Weniger anzeigen' : `Alle ${items.length} anzeigen`}
              </button>
            )}
            <button type="button" onClick={onReset} className="btn-danger">
              Alle zurücksetzen
            </button>
          </div>
        </>
      )}
    </section>
  );
}
