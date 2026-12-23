import { describe, expect, it } from 'vitest';
import { CATEGORIES, categorize, resolveOrder } from './categories';

describe('categorize', () => {
  it.each([
    // Schweizer Begriffe aus dem Auftrag
    ['Rüebli', 'produce'], ['Poulet', 'meat'], ['Rahm', 'dairy'], ['Gipfeli', 'bread'], ['Glace', 'frozen'],
    // Alltag
    ['Milch', 'dairy'], ['Eier', 'dairy'], ['Ei', 'dairy'], ['Brot', 'bread'], ['Hackfleisch', 'meat'],
    ['Joghurt', 'dairy'], ['Cola', 'drinks'], ['Chips', 'snacks'], ['WC-Papier', 'household'], ['Shampoo', 'care'],
    ['Zucchetti', 'produce'], ['Cervelat', 'meat'], ['Schoggi', 'snacks'], ['Rivella', 'drinks'], ['Hörnli', 'pantry'],
    ['Peterli', 'produce'], ['Nüsslisalat', 'produce'], ['Thon', 'pantry'], ['Abfallsäcke', 'household'],
    // Schreibweisen: gross/klein, ohne Umlaut, Einzahl/Mehrzahl
    ['rüebli', 'produce'], ['Ruebli', 'produce'], ['KÄSE', 'dairy'], ['Kaese', 'dairy'], ['Tomate', 'produce'],
    ['Tomaten', 'produce'], ['Äpfel', 'produce'], ['Zwiebeln', 'produce'], ['Öl', 'pantry'],
    // Zusammensetzungen
    ['Vollkornbrot', 'bread'], ['Basmatireis', 'pantry'], ['Kirschtomaten', 'produce'], ['Erdbeerjoghurt', 'dairy'],
    ['Traubensaft', 'drinks'], ['Erdbeerkonfitüre', 'pantry'], ['Vanilleglace', 'frozen'], ['Pfefferminztee', 'pantry'],
    // Fallen
    ['Zahnpasta', 'care'], ['Apfelsaft', 'drinks'], ['Eistee', 'drinks'], ['Reis', 'pantry'], ['Kokosmilch', 'pantry'],
    ['Brotaufstrich', 'pantry'], ['Tomatensauce', 'pantry'], ['Erdnussbutter', 'pantry'], ['Fischstäbli', 'frozen'],
    ['Glasreiniger', 'household'], ['Sonnencreme', 'care'], ['Fleischkäse', 'meat'], ['Eisbergsalat', 'produce'],
    ['Handseife', 'care'], ['Hustensirup', 'care'], ['Olivenöl', 'pantry'], ['Glühbirnen', 'household'],
    // mehrere Wörter
    ['Bio Eier', 'dairy'], ['Rote Linsen', 'pantry'], ['Chips Paprika', 'snacks'], ['Joghurt Erdbeere', 'dairy'],
    ['Saure Gurken', 'pantry'], ['Tiefkühl Erbsen', 'frozen'], ['TK Spinat', 'frozen'], ['Crème fraîche', 'dairy'],
    // unbekannt
    ['Schrauben', 'other'], ['Geschenk für Lena', 'other'], ['', 'other'], ['123', 'other'],
  ])('%s → %s', (name, category) => {
    expect(categorize(name)).toBe(category);
  });
});

describe('resolveOrder', () => {
  const ids = CATEGORIES.map((c) => c.id);
  it('nimmt ohne Einstellung die Standardreihenfolge', () => {
    expect(resolveOrder(undefined)).toEqual(ids);
  });
  it('ergänzt fehlende und verwirft unbekannte oder doppelte Abteilungen', () => {
    const order = resolveOrder(['frozen', 'quatsch', 'frozen', 'bread']);
    expect(order.slice(0, 2)).toEqual(['frozen', 'bread']);
    expect([...order].sort()).toEqual([...ids].sort());
  });
});
