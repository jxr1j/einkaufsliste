export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'offline'
  | 'not-configured'
  | 'wrong-config'
  | 'auth-disabled'
  | 'no-database'
  | 'error';

/** Übersetzt Fehlercodes von Firebase in einen Zustand, den die App erklären kann. */
export function statusFromError(code: string): ConnectionStatus {
  switch (code) {
    // Die Regeln sperren das Test-Dokument. Wer abgewiesen wird, hat die Datenbank also erreicht.
    case 'permission-denied':
      return 'connected';
    case 'unavailable':
    case 'auth/network-request-failed':
      return 'offline';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
    case 'auth/configuration-not-found':
      return 'auth-disabled';
    case 'not-found':
      return 'no-database';
  }
  return code.startsWith('auth/api-key-not-valid') || code === 'auth/invalid-api-key' ? 'wrong-config' : 'error';
}
