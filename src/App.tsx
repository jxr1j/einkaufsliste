import { useCallback, useEffect, useState } from 'react';
import { InstallHint } from './components/InstallHint';
import { UpdateBanner } from './components/UpdateBanner';
import { checkConnection, type ConnectionResult } from './lib/check-connection';
import type { ConnectionStatus } from './lib/connection-status';

const TEXTS: Record<ConnectionStatus, { title: string; text: string; dot: string }> = {
  connecting: { title: 'Verbinden …', text: 'Einen Moment bitte.', dot: 'bg-stone-400 animate-pulse' },
  connected: { title: 'Verbunden', text: 'Anmeldung und Datenbank funktionieren.', dot: 'bg-green-600' },
  offline: { title: 'Offline', text: 'Die App läuft, hat aber gerade kein Internet.', dot: 'bg-amber-500' },
  'not-configured': {
    title: 'Noch nicht eingerichtet',
    text: 'Es fehlt noch die Verbindung zu Firebase.',
    dot: 'bg-amber-500',
  },
  'wrong-config': {
    title: 'Konfiguration stimmt nicht',
    text: 'Der apiKey in der Firebase-Konfiguration ist ungültig.',
    dot: 'bg-red-600',
  },
  'auth-disabled': {
    title: 'Anmeldung fehlt',
    text: 'In der Firebase-Konsole ist die Anmeldemethode «Anonym» noch nicht aktiviert.',
    dot: 'bg-red-600',
  },
  'no-database': {
    title: 'Datenbank fehlt',
    text: 'In der Firebase-Konsole ist noch keine Firestore-Datenbank erstellt.',
    dot: 'bg-red-600',
  },
  error: { title: 'Keine Verbindung', text: 'Etwas hat nicht geklappt. Bitte nochmals versuchen.', dot: 'bg-red-600' },
};

export default function App() {
  const [result, setResult] = useState<ConnectionResult>({ status: 'connecting' });

  const check = useCallback(() => {
    setResult({ status: 'connecting' });
    void checkConnection().then(setResult);
  }, []);

  useEffect(() => {
    check();
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    return () => {
      window.removeEventListener('online', check);
      window.removeEventListener('offline', check);
    };
  }, [check]);

  const { title, text, dot } = TEXTS[result.status];
  const ok = result.status === 'connected' || result.status === 'connecting';

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col pt-safe pb-safe">
      <main className="flex flex-1 flex-col gap-4 p-5">
        <h1 className="text-3xl font-bold">Einkaufsliste</h1>
        <section role="status" className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            <span className={`size-3.5 shrink-0 rounded-full ${dot}`} />
            {title}
          </h2>
          <p className="mt-2 text-stone-700 dark:text-stone-300">{text}</p>
          {!ok && result.code && <p className="mt-2 text-sm break-words text-stone-500 dark:text-stone-400">{result.code}</p>}
          {!ok && result.status !== 'not-configured' && (
            <button
              type="button"
              onClick={check}
              className="mt-4 min-h-14 w-full rounded-2xl bg-green-700 px-4 text-lg font-semibold text-white active:bg-green-800"
            >
              Nochmals versuchen
            </button>
          )}
        </section>
        <InstallHint />
        <div className="mt-auto space-y-3">
          <UpdateBanner />
          <p className="text-center text-sm text-stone-500 dark:text-stone-400">Version {__APP_VERSION__}</p>
        </div>
      </main>
    </div>
  );
}
