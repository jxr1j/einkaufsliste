import { categoryLabel } from '../domain/categories';
import { categoryOf } from '../domain/products';
import type { FamilyData } from './useFamilyData';

/** Der Familiencode ist absichtlich nicht dabei: Er ist ein Schlüssel und gehört nicht in eine Datei. */
export function buildExport(data: FamilyData, now = new Date()) {
  const names = new Map(data.members.map((m) => [m.uid, m.name]));
  return {
    app: 'Einkaufsliste',
    version: 1,
    exportedAt: now.toISOString(),
    members: data.members.map((m) => m.name),
    categoryOrder: data.categoryOrder.map(categoryLabel),
    lists: data.lists.map((list) => ({
      name: list.name,
      items: data.items
        .filter((i) => i.listId === list.id)
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((i) => ({
          name: i.name,
          quantity: i.qty,
          note: i.note,
          category: categoryLabel(categoryOf(i.name, data.products)),
          done: i.done,
          addedBy: names.get(i.addedBy) ?? i.addedByName,
          addedAt: new Date(i.createdAt).toISOString(),
        })),
    })),
    products: [...data.products.values()]
      .sort((a, b) => b.count - a.count)
      .map((p) => ({ name: p.name, timesBought: p.count, category: categoryLabel(categoryOf(p.name, data.products)) })),
  };
}

export async function shareExport(data: FamilyData) {
  const json = JSON.stringify(buildExport(data), null, 2);
  const file = new File([json], `einkaufsliste-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  // Installierte iOS-Apps können nicht herunterladen, aber teilen ("In Dateien sichern").
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
