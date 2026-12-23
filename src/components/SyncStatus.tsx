import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { useHasPendingWrites } from '../data/sync';

/** Zeigt einen Zustand erst an, wenn er eine Weile dauert. Sonst flackert die Anzeige bei jedem Antippen. */
function useSettled(value: boolean, delayMs: number) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!value) {
      setSettled(false);
      return;
    }
    const timer = setTimeout(() => setSettled(true), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return value && settled;
}

export function SyncStatus({ offline }: { offline: boolean }) {
  const pending = useHasPendingWrites();
  const showOffline = useSettled(offline, navigator.onLine ? 4000 : 0);
  const showPending = useSettled(pending, 1500);
  if (!showOffline && !showPending) return null;
  return (
    <p className="muted flex items-center gap-1.5 px-4 pb-2 text-sm">
      {showOffline ? <CloudOff size={16} /> : <RefreshCw size={16} />}
      {showOffline
        ? showPending
          ? 'Offline. Änderungen werden später abgeglichen.'
          : 'Offline'
        : 'Wird abgeglichen …'}
    </p>
  );
}
