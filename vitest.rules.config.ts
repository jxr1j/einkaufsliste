import { defineConfig } from 'vitest/config';

// Läuft gegen den Firestore-Emulator: npm run test:rules
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 15_000 },
});
