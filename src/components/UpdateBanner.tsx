import { useRegisterSW } from 'virtual:pwa-register/react';

export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Installierte Apps werden selten neu geladen: beim Zurückkehren nach einer neuen Version schauen.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) registration?.update().catch(() => {});
      });
    },
  });

  if (!needRefresh) return null;
  return (
    <button
      type="button"
      onClick={() => void updateServiceWorker(true)}
      className="mx-3 mb-2 min-h-12 rounded-2xl bg-green-700 px-4 font-semibold text-white active:bg-green-800"
    >
      Neue Version laden
    </button>
  );
}
