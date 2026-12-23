import { expect, it } from 'vitest';
import { resolveOrder } from '../domain/categories';
import { buildExport } from './export';

it('exportiert Listen und Produkte, aber nicht den Familiencode', () => {
  const result = buildExport(
    {
      family: { code: 'K7MPX4RT9HWC' },
      members: [{ uid: 'a', name: 'Anna', joinedAt: 1 }],
      lists: [{ id: 'l1', name: 'Migros', createdAt: 1 }],
      items: [
        { id: 'i1', listId: 'l1', name: 'Milch', qty: '2', note: 'die laktosefreie', addedBy: 'a', addedByName: 'Alt', done: false, doneAt: null, createdAt: 0 },
        { id: 'i2', listId: 'weg', name: 'Verwaist', qty: '', note: '', addedBy: 'x', addedByName: 'X', done: false, doneAt: null, createdAt: 0 },
      ],
      products: new Map([['brot', { key: 'brot', name: 'Brot', count: 3 }]]),
      categoryOrder: resolveOrder(undefined),
    },
    new Date(0),
  );
  expect(result.lists).toEqual([
    {
      name: 'Migros',
      items: [
        { name: 'Milch', quantity: '2', note: 'die laktosefreie', category: 'Milch & Eier', done: false, addedBy: 'Anna', addedAt: '1970-01-01T00:00:00.000Z' },
      ],
    },
  ]);
  expect(result.products).toEqual([{ name: 'Brot', timesBought: 3, category: 'Brot' }]);
  expect(JSON.stringify(result)).not.toContain('K7MPX4RT9HWC');
});
