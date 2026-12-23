import { describe, expect, it } from 'vitest';
import { statusFromError } from './connection-status';

describe('statusFromError', () => {
  it.each([
    ['permission-denied', 'connected'],
    ['unavailable', 'offline'],
    ['auth/network-request-failed', 'offline'],
    ['auth/admin-restricted-operation', 'auth-disabled'],
    ['auth/configuration-not-found', 'auth-disabled'],
    ['not-found', 'no-database'],
    ['auth/api-key-not-valid.-please-pass-a-valid-api-key.', 'wrong-config'],
    ['auth/invalid-api-key', 'wrong-config'],
    ['irgendwas', 'error'],
  ])('%s → %s', (code, status) => {
    expect(statusFromError(code)).toBe(status);
  });
});
