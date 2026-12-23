import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Fenster, das von unten kommt. <dialog> bringt Fokus, Escape und die Zurück-Taste auf Android mit. */
export function Sheet({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mt-auto mb-0 max-h-[calc(var(--app-height,100dvh)-1rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-stone-50 text-stone-900 backdrop:bg-black/50 dark:bg-stone-950 dark:text-stone-100"
    >
      <div className="p-5 pb-safe">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Schliessen" className="btn-icon -mr-2">
            <X />
          </button>
        </div>
        <div className="space-y-4 pb-5">{children}</div>
      </div>
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  text: string;
  confirm: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({ title, text, confirm, busy, error, onConfirm, onClose }: ConfirmProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p>{text}</p>
      {error && <p role="alert" className="font-medium text-red-700 dark:text-red-300">{error}</p>}
      <button type="button" disabled={busy} onClick={onConfirm} className="btn-danger">
        {busy ? 'Einen Moment …' : confirm}
      </button>
      <button type="button" onClick={onClose} className="btn-secondary">
        Abbrechen
      </button>
    </Sheet>
  );
}
