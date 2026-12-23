import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

interface ToastData {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

type ShowToast = (text: string, action?: ToastData['action']) => void;

const ShowContext = createContext<ShowToast>(() => {});
const ToastContext = createContext<{ toast: ToastData | null; close: () => void }>({ toast: null, close: () => {} });

const DURATION_MS = 8000;
let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const show = useCallback<ShowToast>((text, action) => setToast({ id: nextId++, text, action }), []);
  const close = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(close, DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast, close]);

  const value = useMemo(() => ({ toast, close }), [toast, close]);
  return (
    <ShowContext value={show}>
      <ToastContext value={value}>{children}</ToastContext>
    </ShowContext>
  );
}

export const useToast = () => useContext(ShowContext);

/** Steht im normalen Seitenfluss, damit die Meldung nichts verdeckt. */
export function ToastSlot() {
  const { toast, close } = useContext(ToastContext);
  return (
    <div role="status">
      {toast && (
        <div
          key={toast.id}
          className="mx-3 mb-2 flex min-h-14 items-center gap-2 rounded-2xl bg-stone-800 py-1 pr-2 pl-4 text-white dark:bg-stone-200 dark:text-stone-900"
        >
          <span className="min-w-0 flex-1 py-2 break-words">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                close();
              }}
              className="min-h-12 shrink-0 rounded-xl px-3 font-bold text-green-300 active:bg-white/10 dark:text-green-800 dark:active:bg-black/10"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
