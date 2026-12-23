import { useRegisterSW } from 'virtual:pwa-register/react';

export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <button
      type="button"
      onClick={() => void updateServiceWorker(true)}
      className="min-h-14 w-full rounded-2xl bg-green-700 px-4 text-lg font-semibold text-white active:bg-green-800"
    >
      Neue Version laden
    </button>
  );
}
