import { categorize, isCategory, type CategoryId } from './categories';
import { parseEntry, splitEntries } from './parse';

export interface Product {
  key: string;
  name: string;
  count: number;
  category?: string;
}

/** Schlüssel für "derselbe Artikel". Dient auch als Dokument-ID, darum ohne Schrägstrich. */
export function productKey(name: string): string {
  const key = name.trim().toLocaleLowerCase('de-CH').replace(/\s+/g, ' ').replaceAll('/', '-');
  return /^(\.{1,2}|__.*)$/.test(key) ? `_${key.replace(/^_+/, '')}` : key;
}

/** Was die Familie gelernt hat, geht vor dem Wörterbuch. */
export function categoryOf(name: string, products: ReadonlyMap<string, Product>): CategoryId {
  const learned = products.get(productKey(name))?.category;
  return isCategory(learned) ? learned : categorize(name);
}

const byCount = (a: Product, b: Product) => b.count - a.count || a.name.localeCompare(b.name, 'de');

/** Häufig gekaufte Artikel, die nicht schon offen auf der Liste stehen. */
export function frequentProducts(products: Iterable<Product>, openKeys: ReadonlySet<string>, max = 12): Product[] {
  return [...products]
    .filter((p) => p.count > 0 && !openKeys.has(p.key))
    .sort(byCount)
    .slice(0, max);
}

/** Vorschläge zum Teil, der gerade getippt wird (nach dem letzten Komma, ohne Menge). */
export function suggestProducts(
  products: Iterable<Product>,
  input: string,
  openKeys: ReadonlySet<string>,
  max = 6,
): Product[] {
  const query = productKey(parseEntry(splitEntries(input).at(-1) ?? '').name);
  if (!query) return [];
  const rank = (p: Product) => (p.key.startsWith(query) ? 0 : p.key.includes(` ${query}`) ? 1 : 2);
  return [...products]
    .filter((p) => p.count > 0 && !openKeys.has(p.key) && rank(p) < 2)
    .sort((a, b) => rank(a) - rank(b) || byCount(a, b))
    .slice(0, max);
}

/** Ersetzt das angefangene Wort durch den Vorschlag und behält Menge und frühere Artikel: "Brot, 2 mil" → "Brot,2 Milch" */
export function applySuggestion(input: string, name: string): string {
  const parts = splitEntries(input);
  const { qty } = parseEntry(parts.pop() ?? '');
  return [...parts, `${qty} ${name}`.trim()].join(', ');
}
