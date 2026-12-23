import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, formatCode, generateCode, isValidCode, normalizeCode } from './family-code';

describe('Familiencode', () => {
  it('ist lang genug, gültig und jedes Mal anders', () => {
    const codes = Array.from({ length: 500 }, generateCode);
    expect(codes.every((c) => c.length >= 12 && isValidCode(c))).toBe(true);
    expect(new Set(codes).size).toBe(500);
  });

  it('enthält keine verwechselbaren Zeichen', () => {
    expect(CODE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  it('nimmt Kleinschreibung, Leerzeichen und Bindestriche an', () => {
    expect(normalizeCode(' k7mp-x4rt 9hwc ')).toBe('K7MPX4RT9HWC');
    expect(formatCode('K7MPX4RT9HWC')).toBe('K7MP-X4RT-9HWC');
    expect(formatCode('')).toBe('');
  });

  it('weist unvollständige und verwechselbare Codes ab', () => {
    expect(isValidCode('K7MP')).toBe(false);
    expect(isValidCode('K7MPX4RT9HW0')).toBe(false);
  });
});
