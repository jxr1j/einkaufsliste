import { describe, expect, it } from 'vitest';
import { applySuggestion, categoryOf, frequentProducts, productKey, suggestProducts, type Product } from './products';

const make = (name: string, count: number, category?: string): Product => ({ key: productKey(name), name, count, category });
const products = [make('Milch', 9), make('Milchreis', 2), make('Bio Milch', 5), make('Brot', 7), make('Minze', 0, 'produce')];
const map = new Map(products.map((p) => [p.key, p]));
const none = new Set<string>();
const names = (list: Product[]) => list.map((p) => p.name);

describe('productKey', () => {
  it('gleicht Schreibweisen an und taugt als Dokument-ID', () => {
    expect(productKey('  Bio   MILCH ')).toBe('bio milch');
    expect(productKey('Öl/Essig')).toBe('öl-essig');
    expect(productKey('..')).not.toBe('..');
    expect(productKey('__x__')).not.toMatch(/^__/);
  });
});

describe('categoryOf', () => {
  it('nimmt zuerst das Gelernte, dann das Wörterbuch', () => {
    expect(categoryOf('Milch', map)).toBe('dairy');
    expect(categoryOf('milch', new Map([['milch', make('Milch', 1, 'drinks')]]))).toBe('drinks');
    expect(categoryOf('Milch', new Map([['milch', make('Milch', 1, 'quatsch')]]))).toBe('dairy');
  });
});

describe('Vorschläge', () => {
  it('sortiert Häufiges nach Anzahl, ohne Offenes und nie Gekauftes', () => {
    expect(names(frequentProducts(products, none))).toEqual(['Milch', 'Brot', 'Bio Milch', 'Milchreis']);
    expect(names(frequentProducts(products, new Set(['milch'])))).not.toContain('Milch');
  });
  it('findet Wortanfänge, auch nach Menge und Komma', () => {
    expect(names(suggestProducts(products, 'mi', none))).toEqual(['Milch', 'Milchreis', 'Bio Milch']);
    expect(names(suggestProducts(products, 'Eier, 2 bro', none))).toEqual(['Brot']);
    expect(suggestProducts(products, 'Eier, ', none)).toEqual([]);
  });
  it('übernimmt Menge und frühere Artikel', () => {
    expect(applySuggestion('Eier, 2 mil', 'Milch')).toBe('Eier, 2 Milch');
    expect(applySuggestion('mil', 'Milch')).toBe('Milch');
  });
});
