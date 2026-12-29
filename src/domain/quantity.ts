const MAX = 999;

/** Zählt eine Stückzahl hoch oder runter. Leer heisst 1. `null`, wenn es nicht geht: "500 g" oder unter 1. */
export function stepQty(qty: string, by: 1 | -1): string | null {
  const text = qty.trim();
  if (!/^\d*$/.test(text)) return null;
  const next = Number(text || 1) + by;
  if (next < 1 || next > MAX) return null;
  return next === 1 ? '' : String(next);
}
