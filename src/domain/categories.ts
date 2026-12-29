import { DICTIONARY } from './dictionary';

export const CATEGORIES = [
  { id: 'produce', label: 'Früchte & Gemüse' },
  { id: 'bread', label: 'Brot' },
  { id: 'dairy', label: 'Milch & Eier' },
  { id: 'meat', label: 'Fleisch & Fisch' },
  { id: 'pantry', label: 'Vorräte' },
  { id: 'frozen', label: 'Tiefkühl' },
  { id: 'drinks', label: 'Getränke' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'household', label: 'Haushalt' },
  { id: 'care', label: 'Drogerie' },
  { id: 'other', label: 'Sonstiges' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

const IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);
const LABELS = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<CategoryId, string>;

export const isCategory = (id: unknown): id is CategoryId => IDS.includes(id as CategoryId);
export const categoryLabel = (id: CategoryId) => LABELS[id];

/** Gespeicherte Reihenfolge, ergänzt um Abteilungen, die darin fehlen. */
export function resolveOrder(saved: readonly unknown[] | undefined): CategoryId[] {
  const known = [...new Set((saved ?? []).filter(isCategory))];
  return [...known, ...IDS.filter((id) => !known.includes(id))];
}

/** "Rüebli", "Ruebli" und "rüebli" werden gleich. */
function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([aou])e/g, '$1')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Gleicht Einzahl und Mehrzahl an: "Tomate" und "Tomaten" → "tomat" */
const stem = (word: string) => word.replace(/^(.{4,}?)(?:en|er|e|n|s)$/, '$1');

const words = new Map<string, CategoryId>();
const phrases: [string, CategoryId][] = [];
for (const [id, list] of Object.entries(DICTIONARY) as [CategoryId, string][]) {
  for (const term of list.split(',')) {
    const parts = tokens(term);
    if (parts.length > 1) phrases.push([` ${parts.map(stem).join(' ')} `, id]);
    else if (parts[0]) {
      for (const key of [parts[0], stem(parts[0])]) if (!words.has(key)) words.set(key, id);
    }
  }
}
phrases.sort((a, b) => b[0].length - a[0].length);

const FROZEN = /^(tiefkuhl|tiefgekuhlt|gefror|tk$)/;
const MIN_SUFFIX = 4;
const SHORT_SUFFIXES = ['tee', 'eis'];

/** Im Deutschen bestimmt das Ende eines Wortes die Sache: Vollkornbrot ist Brot, Brotaufstrich nicht. */
function lookup(word: string): CategoryId | undefined {
  for (let start = 0; start === 0 || word.length - start >= MIN_SUFFIX; start++) {
    const end = word.slice(start);
    const hit = words.get(end) ?? words.get(stem(end));
    if (hit) return hit;
  }
  const short = SHORT_SUFFIXES.find((s) => word.endsWith(s));
  return short ? words.get(short) : undefined;
}

export function categorize(name: string): CategoryId {
  const parts = tokens(name);
  if (parts.some((p) => FROZEN.test(p))) return 'frozen';
  const joined = ` ${parts.map(stem).join(' ')} `;
  const phrase = phrases.find(([p]) => joined.includes(p));
  if (phrase) return phrase[1];
  for (const part of parts) {
    const hit = lookup(part);
    if (hit) return hit;
  }
  return 'other';
}

/** Steht genau dieses Wort im Wörterbuch? Anders als `categorize` ohne Raten über die Wortendung. */
export function isKnownWord(word: string): boolean {
  const parts = tokens(word);
  return parts.length === 1 && (words.has(parts[0]) || words.has(stem(parts[0])));
}
