// Gescannte Produkte merkt sich nur dieses Gerät. So klappt der zweite Scan ohne Internet und mit dem
// selbst korrigierten Namen, ohne dass die Security Rules geändert werden müssen.
const KEY = 'einkaufsliste:barcodes';
const MAX = 500;

export interface ScannedProduct {
  name: string;
  note: string;
}

type Saved = [code: string, name: string, note: string];

function load(): Saved[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((e) => Array.isArray(e) && e.length === 3 && e.every((v) => typeof v === 'string')) : [];
  } catch {
    return [];
  }
}

export function findBarcode(code: string): ScannedProduct | undefined {
  const hit = load().find(([c]) => c === code);
  return hit && { name: hit[1], note: hit[2] };
}

export function rememberBarcode(code: string, { name, note }: ScannedProduct) {
  try {
    const next: Saved[] = [[code, name, note], ...load().filter(([c]) => c !== code)];
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)));
  } catch (err) {
    console.warn('Barcode konnte nicht gemerkt werden', err);
  }
}

export const forgetBarcodes = () => localStorage.removeItem(KEY);
