import { isKnownWord } from './categories';
import { isUnit, parseEntry, type Entry } from './parse';

const NUMBERS: Record<string, string> = {
  zwei: '2', zwo: '2', drei: '3', vier: '4', fünf: '5', sechs: '6', sieben: '7', acht: '8', neun: '9', zehn: '10',
  elf: '11', zwölf: '12', zwanzig: '20', hundert: '100', zweihundert: '200', dreihundert: '300', vierhundert: '400',
  fünfhundert: '500', halbes: '½', halbe: '½', halber: '½', halben: '½',
};
const ONE = /^eine?[nrms]?$/i;
const SEPARATOR = /^(?:und|sowie|plus|dann|noch|komma|ausserdem|außerdem)$/i;
const NUMBER = /^(?:\d+(?:[.,]\d+)?x?|[½¼¾])$/;

/** "500g" wird zu "500 g", damit Zahl und Einheit einzeln erkannt werden. */
const words = (text: string) =>
  text
    .replace(/(\d)(kg|g|ml|dl|cl|l)\b/gi, '$1 $2')
    .split(/\s+/)
    .filter(Boolean);

/** Zahlwörter in Ziffern. "ein Brot" ist einfach Brot, "ein Liter Milch" aber "1 Liter Milch". */
function digits(list: string[]): string[] {
  return list.flatMap((word, i) => {
    const next = list[i + 1];
    if (ONE.test(word) && next) return isUnit(next) ? ['1'] : [];
    return [NUMBERS[word.toLowerCase()] ?? word];
  });
}

/**
 * Macht aus Gesprochenem einzelne Artikel. Die Spracherkennung liefert selten Satzzeichen, darum trennt auch
 * eine neue Menge ("Milch 2 Brot") und der Übergang zwischen zwei bekannten Artikeln ("Milch Brot Eier").
 */
export function parseSpoken(text: string): Entry[] {
  const parts: string[][] = [];
  for (const chunk of text.split(/(?<!\d),|,(?!\d)|[;\n!?]|\.(?!\d)/)) {
    let part: string[] = [];
    const flush = () => {
      if (part.length) parts.push(part);
      part = [];
    };
    const list = digits(words(chunk));
    list.forEach((word, i) => {
      if (SEPARATOR.test(word)) return flush();
      const previous = part.at(-1);
      if (previous && !NUMBER.test(previous) && !isUnit(previous)) {
        // "Hackfleisch 500 g" am Schluss gehört zusammen, "Milch 500 g Hackfleisch" nicht.
        const next = list[i + 1];
        const after = next && isUnit(next) ? list[i + 2] : next;
        const newAmount = NUMBER.test(word) && after && !SEPARATOR.test(after);
        if (newAmount || (isKnownWord(previous) && isKnownWord(word))) flush();
      }
      part.push(word);
    });
    flush();
  }
  return parts.map((part) => parseEntry(part.join(' '))).filter((entry) => /\p{L}/u.test(entry.name));
}
