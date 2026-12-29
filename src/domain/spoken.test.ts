import { describe, expect, it } from 'vitest';
import { parseSpoken } from './spoken';

const say = (text: string) => parseSpoken(text).map(({ name, qty }) => (qty ? `${qty}|${name}` : name));

describe('parseSpoken', () => {
  it.each([
    ['Milch', ['Milch']],
    ['zwei Milch Brot und Eier', ['2|Milch', 'Brot', 'Eier']],
    ['Milch Brot Eier', ['Milch', 'Brot', 'Eier']],
    ['Milch, Brot, Eier.', ['Milch', 'Brot', 'Eier']],
    ['Milch 2 Brot 3 Joghurt', ['Milch', '2|Brot', '3|Joghurt']],
    ['500 g Hackfleisch und ein Liter Milch', ['500 g|Hackfleisch', '1 Liter|Milch']],
    ['500g Hackfleisch 6 Eier', ['500 g|Hackfleisch', '6|Eier']],
    ['Hackfleisch 500 g', ['500 g|Hackfleisch']],
    ['Milch 500 g Hackfleisch', ['Milch', '500 g|Hackfleisch']],
    ['fünfhundert Gramm Mehl', ['500 Gramm|Mehl']],
    ['ein Brot und eine Zahnpasta', ['Brot', 'Zahnpasta']],
    ['ein halbes Kilo Tomaten', ['½ Kilo|Tomaten']],
    ['1,5 l Cola und Brot', ['1,5 l|Cola', 'Brot']],
    ['rote Äpfel Milch', ['Rote Äpfel', 'Milch']],
    ['laktosefreie Milch und dann noch Rüebli', ['Laktosefreie Milch', 'Rüebli']],
    ['Geschenkpapier', ['Geschenkpapier']],
    ['', []],
    ['und', []],
    ['2', []],
  ])('"%s"', (text, expected) => expect(say(text)).toEqual(expected));
});
