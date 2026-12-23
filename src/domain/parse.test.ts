import { describe, expect, it } from 'vitest';
import { MAX_NAME, parseEntries, parseEntry } from './parse';

describe('parseEntry', () => {
  it.each([
    // aus dem Auftrag
    ['2 Milch', 'Milch', '2'],
    ['500 g Hackfleisch', 'Hackfleisch', '500 g'],
    ['3x Joghurt', 'Joghurt', '3'],
    // Schreibweisen
    ['3 x Joghurt', 'Joghurt', '3'],
    ['3× Joghurt', 'Joghurt', '3'],
    ['500g Mehl', 'Mehl', '500 g'],
    ['1 KG Rüebli', 'Rüebli', '1 kg'],
    ['1,5 l Milch', 'Milch', '1,5 l'],
    ['1.5l Cola', 'Cola', '1.5 l'],
    ['1/2 Brot', 'Brot', '1/2'],
    ['½ Brot', 'Brot', '½'],
    ['2 dl Rahm', 'Rahm', '2 dl'],
    ['2 Dosen Mais', 'Mais', '2 Dosen'],
    ['1 Bund Radiesli', 'Radiesli', '1 Bund'],
    ['6er Pack Bier', 'Bier', '6er Pack'],
    ['  2   rote   Äpfel ', 'Rote Äpfel', '2'],
    // Menge am Schluss
    ['Hackfleisch 500 g', 'Hackfleisch', '500 g'],
    ['Joghurt 3x', 'Joghurt', '3'],
    // ohne Menge
    ['Milch', 'Milch', ''],
    ['milch', 'Milch', ''],
    ['öl', 'Öl', ''],
    // Zahlen, die keine Mengen sind
    ['7up', '7up', ''],
    ['WD 40', 'WD 40', ''],
    ['2', '2', ''],
    ['500 g', '500 g', ''],
    ['2 Dosen', 'Dosen', '2'],
    // Einheit nur als ganzes Wort
    ['2 Gurken', 'Gurken', '2'],
    ['3 Lauch', 'Lauch', '3'],
    ['4 Mangos', 'Mangos', '4'],
    ['2 Glasreiniger', 'Glasreiniger', '2'],
  ])('%s', (input, name, qty) => {
    expect(parseEntry(input)).toEqual({ name, qty });
  });

  it('kürzt überlange Namen', () => {
    expect(parseEntry('x'.repeat(500)).name).toHaveLength(MAX_NAME);
  });
});

describe('parseEntries', () => {
  it('trennt mit Komma', () => {
    expect(parseEntries('Brot, Butter, Eier').map((e) => e.name)).toEqual(['Brot', 'Butter', 'Eier']);
  });
  it('verwechselt Dezimalkomma und Trennkomma nicht', () => {
    expect(parseEntries('1,5 l Milch,2 Brot,Eier')).toEqual([
      { name: 'Milch', qty: '1,5 l' },
      { name: 'Brot', qty: '2' },
      { name: 'Eier', qty: '' },
    ]);
  });
  it('ignoriert leere Teile', () => {
    expect(parseEntries(' , Brot,, ')).toEqual([{ name: 'Brot', qty: '' }]);
    expect(parseEntries('   ')).toEqual([]);
  });
});
