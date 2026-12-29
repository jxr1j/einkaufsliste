export interface Entry {
  name: string;
  qty: string;
  /** nur bei gescannten Produkten, z. B. die Marke */
  note?: string;
}

export const MAX_NAME = 80;
export const MAX_QTY = 20;

const METRIC = 'kg|g|gr|mg|l|dl|cl|ml|m|cm|mm';
const PACKS =
  'liter|gramm|kilo|pfund|stück|stk|st|pack|packung|packungen|päckli|päckchen|paket|pakete|dose|dosen|büchse|büchsen|' +
  'flasche|flaschen|glas|gläser|becher|beutel|sack|säcke|säckli|tüte|tüten|kiste|kisten|harass|karton|bund|netz|netze|' +
  'kopf|köpfe|tafel|tafeln|rolle|rollen|scheibe|scheiben|tube|tuben|schale|schalen|paar';
const NUMBER = String.raw`\d+(?:[.,]\d+)?(?:\/\d+)?|[½¼¾]`;

const MULTIPACK = /^(\d+er(?:[- ]?pack)?)\s+(.+)$/i;
const LEADING = new RegExp(String.raw`^(${NUMBER})\s*(?:([x×])|(${METRIC}|${PACKS})\.?)?(?:\s+(.*))?$`, 'i');
const TRAILING = new RegExp(String.raw`^(.*\S)\s+(${NUMBER})\s*(?:([x×])|(${METRIC}|${PACKS})\.?)$`, 'i');
const METRIC_ONLY = new RegExp(`^(?:${METRIC})$`, 'i');
const UNIT_ONLY = new RegExp(`^(?:${METRIC}|${PACKS})$`, 'i');

export const isUnit = (word: string) => UNIT_ONLY.test(word);

function formatQty(number: string, unit: string | undefined): string {
  if (!unit) return number;
  return `${number} ${METRIC_ONLY.test(unit) ? unit.toLowerCase() : unit}`;
}

function entry(name: string, qty = ''): Entry {
  const clean = name.trim();
  return {
    name: (clean.charAt(0).toLocaleUpperCase('de-CH') + clean.slice(1)).slice(0, MAX_NAME).trim(),
    qty: qty.slice(0, MAX_QTY).trim(),
  };
}

/** Erkennt "2 Milch", "500 g Hackfleisch", "3x Joghurt" und auch "Hackfleisch 500 g". */
export function parseEntry(input: string): Entry {
  const text = input.trim().replace(/\s+/g, ' ');

  const multipack = MULTIPACK.exec(text);
  if (multipack) return entry(multipack[2], multipack[1]);

  const lead = LEADING.exec(text);
  if (lead) {
    const [, number, , unit, rest] = lead;
    if (rest) return entry(rest, formatQty(number, unit));
    // "2 Dosen": die Einheit ist hier selbst der Artikel. "500 g" ohne Artikel bleibt, wie es ist.
    if (unit && !METRIC_ONLY.test(unit)) return entry(unit, number);
    return entry(text);
  }

  const trail = TRAILING.exec(text);
  if (trail) return entry(trail[1], formatQty(trail[2], trail[4]));

  return entry(text);
}

/** Trennt bei Komma, Strichpunkt und Zeilenumbruch, aber nicht im Dezimalkomma von "1,5 l". */
export function splitEntries(input: string): string[] {
  return input.split(/(?<!\d),|,(?!\d)|[;\n]/);
}

export function parseEntries(input: string): Entry[] {
  return splitEntries(input)
    .filter((part) => part.trim())
    .map(parseEntry);
}
