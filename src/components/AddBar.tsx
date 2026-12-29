import { useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Check, Mic, Plus, ScanBarcode } from 'lucide-react';
import type { Product } from '../domain/products';
import { applySuggestion, frequentProducts, suggestProducts } from '../domain/products';
import { canDictate, useDictation } from '../lib/useDictation';
import { useToast } from './Toast';

interface Props {
  products: ReadonlyMap<string, Product>;
  openKeys: ReadonlySet<string>;
  onAdd: (text: string) => void;
  onScan: () => void;
  onDictated: (text: string) => void;
}

// Ohne diesen Trick nimmt der Knopf dem Eingabefeld den Fokus weg und die Tastatur klappt zu.
const keepFocus = (e: MouseEvent) => e.preventDefault();

export function AddBar({ products, openKeys, onAdd, onScan, onDictated }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const dictation = useDictation({ onText: onDictated, onError: toast });
  const typing = text.trim() !== '';
  const chips = useMemo(
    () => (typing ? suggestProducts(products.values(), text, openKeys) : frequentProducts(products.values(), openKeys)),
    [products, openKeys, text, typing],
  );

  const add = (value: string) => {
    if (value.trim()) onAdd(value);
    setText('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    add(text);
    input.current?.focus();
  };

  if (dictation.listening) {
    return (
      <div className="border-t border-stone-200 bg-stone-50 pt-2 pb-safe dark:border-stone-800 dark:bg-stone-950">
        <div className="flex gap-2 px-3 py-2">
          <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl border-2 border-red-600 bg-white px-3 py-1 dark:border-red-500 dark:bg-stone-900">
            <Mic className="shrink-0 animate-pulse text-red-600 dark:text-red-400" aria-hidden />
            <p aria-live="polite" className="min-w-0 leading-snug break-words">
              {dictation.interim || (
                <>
                  <span className="font-medium">Ich höre zu …</span>
                  <span className="muted block text-sm">«2 Milch und Brot»</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={dictation.stop}
            className="flex min-h-14 shrink-0 items-center gap-1 rounded-2xl bg-green-700 px-4 text-lg font-semibold text-white active:bg-green-800"
          >
            <Check size={22} aria-hidden /> Fertig
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-stone-200 bg-stone-50 pt-2 pb-safe dark:border-stone-800 dark:bg-stone-950">
      {chips.length > 0 && (
        <div role="group" aria-label={typing ? 'Vorschläge' : 'Häufig gekauft'}>
          {!typing && <p className="muted px-4 text-xs">Häufig gekauft</p>}
          <div className="scrollbar-none flex gap-2 overflow-x-auto px-3 py-1.5">
            {chips.map((p) => (
              <button
                key={p.key}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => add(typing ? applySuggestion(text, p.name) : p.name)}
                className="min-h-12 shrink-0 rounded-full bg-green-100 px-4 font-medium whitespace-nowrap text-green-950 active:bg-green-200 dark:bg-green-950 dark:text-green-100 dark:active:bg-green-900"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <form onSubmit={submit} className="flex gap-2 px-3 py-2">
        <div className="relative min-w-0 flex-1">
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            aria-label="Artikel hinzufügen"
            placeholder="Neuer Artikel …"
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="enter"
            className={`field ${canDictate && !text ? 'pr-12' : ''}`}
          />
          {canDictate && !text && (
            <button
              type="button"
              onClick={dictation.start}
              aria-label="Artikel diktieren"
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-2xl text-green-800 active:opacity-60 dark:text-green-400"
            >
              <Mic size={24} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onScan}
          aria-label="Barcode scannen"
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-stone-200 active:bg-stone-300 dark:bg-stone-800 dark:active:bg-stone-700"
        >
          <ScanBarcode size={28} />
        </button>
        <button
          type="submit"
          onMouseDown={keepFocus}
          aria-label="Hinzufügen"
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-green-700 text-white active:bg-green-800"
        >
          <Plus size={30} />
        </button>
      </form>
    </div>
  );
}
