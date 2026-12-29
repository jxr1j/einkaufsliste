import { describe, expect, it, vi } from 'vitest';
import { isValidBarcode, lookupBarcode, mapOffProduct } from './openFoodFacts';

const full = { status: 1, product: { product_name: 'Haferflocken fein', brands: 'Migros Bio, Migros' } };
const response = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

describe('isValidBarcode', () => {
  it.each(['4006381333931', '7613035676497', '96385074', '036000291452'])('akzeptiert %s', (code) =>
    expect(isValidBarcode(code)).toBe(true),
  );
  it.each(['4006381333932', '96385075', '123', '40063813339a1', ''])('verwirft "%s"', (code) =>
    expect(isValidBarcode(code)).toBe(false),
  );
});

describe('mapOffProduct', () => {
  it('liest Name und erste Marke', () =>
    expect(mapOffProduct(full)).toEqual({ kind: 'found', name: 'Haferflocken fein', brand: 'Migros Bio' }));
  it('nimmt den deutschen Namen vor dem französischen', () =>
    expect(mapOffProduct({ status: 1, product: { product_name: 'Lait entier', product_name_de: ' Voll  milch ' } })).toEqual({
      kind: 'found',
      name: 'Voll milch',
      brand: '',
    }));
  it('überspringt leere Namen', () =>
    expect(mapOffProduct({ product: { product_name_de: '', product_name: 'Rivella' } })).toMatchObject({ name: 'Rivella' }));
  it('behält die Marke, wenn der Name fehlt', () =>
    expect(mapOffProduct({ product: { brands: 'Zweifel' } })).toEqual({ kind: 'found', name: '', brand: 'Zweifel' }));
  it.each([{ status: 0 }, {}, null, 'garbage', { status: 1, product: {} }])('meldet Unbekanntes: %j', (json) =>
    expect(mapOffProduct(json)).toEqual({ kind: 'notFound' }),
  );
});

describe('lookupBarcode', () => {
  it('überträgt nur den Barcode', async () => {
    const fetchFn = vi.fn(async () => response(200, full));
    expect((await lookupBarcode('7613035676497', { fetchFn, online: true })).kind).toBe('found');
    expect(String((fetchFn.mock.calls[0] as unknown[])[0])).toMatch(
      /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/7613035676497\.json\?fields=/,
    );
  });
  it('fragt offline gar nicht erst an', async () => {
    const fetchFn = vi.fn();
    expect((await lookupBarcode('1', { fetchFn, online: false })).kind).toBe('offline');
    expect(fetchFn).not.toHaveBeenCalled();
  });
  it('unterscheidet nicht gefunden, offline und Fehler', async () => {
    const run = (fetchFn: () => Promise<Response>) => lookupBarcode('1', { fetchFn, online: true });
    expect((await run(async () => response(404, {}))).kind).toBe('notFound');
    expect((await run(() => Promise.reject(new TypeError('Failed to fetch')))).kind).toBe('offline');
    expect((await run(async () => response(503, {}))).kind).toBe('error');
    const unreadable = { ok: true, status: 200, json: () => Promise.reject(new SyntaxError('x')) } as unknown as Response;
    expect((await run(async () => unreadable)).kind).toBe('error');
  });
  it('bricht nach der Wartezeit ab', async () => {
    const fetchFn = (_: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) =>
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
      );
    const r = await lookupBarcode('1', { fetchFn: fetchFn as typeof fetch, timeoutMs: 10, online: true });
    expect(r).toEqual({ kind: 'error', message: 'Open Food Facts antwortet nicht (Zeitüberschreitung).' });
  });
});
