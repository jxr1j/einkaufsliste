// Aus GymLog übernommen und auf Name und Marke gekürzt. Übertragen wird nur der Barcode.
export const OFF_URL = 'https://world.openfoodfacts.org/api/v2/product/';
const OFF_FIELDS = 'product_name,product_name_de,product_name_en,generic_name_de,generic_name,brands';

export type OffLookup =
  | { kind: 'found'; name: string; brand: string }
  | { kind: 'notFound' }
  | { kind: 'offline' }
  | { kind: 'error'; message: string };

/** EAN-8, UPC-A (12) oder EAN-13 mit gültiger Prüfziffer. */
export function isValidBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  // Gewichte 3,1,3,1 … von rechts, ohne Prüfziffer
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');

/** Deutsch zuerst: Schweizer Produkte sind oft auf Französisch oder Italienisch erfasst. */
export function mapOffProduct(json: unknown): OffLookup {
  const body = (json ?? {}) as { status?: unknown; product?: Record<string, unknown> };
  const p = body.product;
  if (body.status === 0 || !p || typeof p !== 'object') return { kind: 'notFound' };
  const name =
    str(p.product_name_de) || str(p.product_name) || str(p.generic_name_de) || str(p.product_name_en) || str(p.generic_name);
  const brand = str(str(p.brands).split(',')[0]);
  return name || brand ? { kind: 'found', name, brand } : { kind: 'notFound' };
}

/** Schlägt einen Barcode bei Open Food Facts nach. Wirft nie einen Fehler. */
export async function lookupBarcode(
  barcode: string,
  { fetchFn = fetch, timeoutMs = 10000, online = typeof navigator === 'undefined' ? true : navigator.onLine } = {},
): Promise<OffLookup> {
  if (!online) return { kind: 'offline' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(`${OFF_URL}${encodeURIComponent(barcode)}.json?fields=${OFF_FIELDS}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return { kind: 'notFound' };
    if (!res.ok) return { kind: 'error', message: `Open Food Facts antwortet nicht (Fehler ${res.status}).` };
    return mapOffProduct(await res.json());
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return { kind: 'error', message: 'Open Food Facts antwortet nicht (Zeitüberschreitung).' };
    // Ohne Verbindung wirft fetch einen TypeError
    if (e instanceof TypeError) return { kind: 'offline' };
    return { kind: 'error', message: 'Die Antwort von Open Food Facts war unlesbar.' };
  } finally {
    clearTimeout(timer);
  }
}
