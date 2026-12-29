import { useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { forgetPurchases, restorePurchases, setCategoryOrder } from '../data/actions';
import { shareExport } from '../data/export';
import { leaveFamily, renameMember, renewCode, UserError } from '../data/family';
import type { Session } from '../data/session';
import type { Member } from '../data/types';
import type { FamilyData } from '../data/useFamilyData';
import type { Product } from '../domain/products';
import { CategoryOrder } from './CategoryOrder';
import { CodeCard } from './CodeCard';
import { FrequentItems } from './FrequentItems';
import { InstallHint } from './InstallHint';
import { ConfirmSheet } from './Sheet';
import { ToastSlot, useToast } from './Toast';

interface Props {
  session: Session;
  data: FamilyData;
  onClose: () => void;
}

type Dialog = { type: 'renew' } | { type: 'leave' } | { type: 'remove'; member: Member } | { type: 'reset' };

export function SettingsScreen({ session, data, onClose }: Props) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  const me = data.members.find((m) => m.uid === session.uid);

  const close = () => {
    setDialog(null);
    setError('');
  };

  const forget = (products: Product[], message: string) => {
    forgetPurchases(session.familyId, products);
    toast(message, { label: 'Rückgängig', run: () => restorePurchases(session.familyId, products) });
  };

  const confirm = async () => {
    if (!dialog) return;
    if (dialog.type === 'reset') {
      // geht auch offline, darum ohne Warten
      forget([...data.products.values()].filter((p) => p.count > 0), 'Häufig gekaufte Artikel zurückgesetzt.');
      close();
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (dialog.type === 'leave') {
        await leaveFamily(session);
        return;
      }
      await renewCode(session.familyId, dialog.type === 'remove' ? dialog.member.uid : undefined);
      toast(dialog.type === 'remove' ? `${dialog.member.name} wurde entfernt. Es gibt einen neuen Code.` : 'Es gibt einen neuen Code.');
      close();
    } catch (err) {
      setError(err instanceof UserError ? err.message : 'Das hat nicht geklappt. Bitte nochmals versuchen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col">
      <header className="flex items-center gap-1 px-2 pt-safe">
        <button type="button" onClick={onClose} aria-label="Zurück" className="btn-icon my-2">
          <ArrowLeft />
        </button>
        <h1 className="text-2xl font-bold">Einstellungen</h1>
      </header>

      <main className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 pt-1 pb-8">
        <section className="card space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Familiencode</h2>
            <p className="muted">Damit treten andere bei, und du selbst auf einem neuen Handy. Nur an die Familie weitergeben.</p>
          </div>
          {data.family && <CodeCard code={data.family.code} />}
          <button type="button" onClick={() => setDialog({ type: 'renew' })} className="btn-secondary">
            Code erneuern
          </button>
        </section>

        <section className="card">
          <h2 className="text-lg font-semibold">Mitglieder</h2>
          <ul className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
            {data.members.map((m) => (
              <li key={m.uid} className="flex min-h-14 items-center gap-2">
                <span className="min-w-0 flex-1 py-2 text-lg break-words">
                  {m.name} {m.uid === session.uid && <span className="muted text-base">(du)</span>}
                  <span className="muted block text-sm">dabei seit {new Date(m.joinedAt).toLocaleDateString('de-CH')}</span>
                </span>
                {m.uid !== session.uid && (
                  <button
                    type="button"
                    onClick={() => setDialog({ type: 'remove', member: m })}
                    aria-label={`${m.name} entfernen`}
                    className="min-h-12 rounded-xl px-3 font-medium text-red-700 active:bg-red-100 dark:text-red-300 dark:active:bg-red-950"
                  >
                    Entfernen
                  </button>
                )}
              </li>
            ))}
          </ul>
          {me && <NameForm key={me.name} name={me.name} onSave={(name) => renameMember(session, name)} />}
        </section>

        <section className="card">
          <h2 className="text-lg font-semibold">Reihenfolge der Abteilungen</h2>
          <p className="muted mb-3">Am Griff rechts ziehen, bis es zum Weg durch euren Laden passt. Gilt für die ganze Familie.</p>
          <CategoryOrder order={data.categoryOrder} onChange={(order) => setCategoryOrder(session.familyId, order)} />
        </section>

        <FrequentItems
          products={data.products}
          onRemove={(p) => forget([p], `«${p.name}» wird nicht mehr vorgeschlagen.`)}
          onReset={() => setDialog({ type: 'reset' })}
        />

        <InstallHint />

        <section className="card space-y-3">
          <h2 className="text-lg font-semibold">Daten</h2>
          <button type="button" onClick={() => void shareExport(data)} className="btn-secondary">
            Als JSON exportieren
          </button>
          <button type="button" onClick={() => setDialog({ type: 'leave' })} className="btn-danger">
            Familie verlassen
          </button>
        </section>
        <p className="muted text-center text-sm">Version {__APP_VERSION__}</p>
      </main>
      <ToastSlot />

      {dialog && (
        <ConfirmSheet
          {...confirmTexts(dialog, data.members.length === 1)}
          busy={busy}
          error={error}
          onConfirm={() => void confirm()}
          onClose={close}
        />
      )}
    </div>
  );
}

function confirmTexts(dialog: Dialog, alone: boolean) {
  switch (dialog.type) {
    case 'renew':
      return {
        title: 'Code erneuern?',
        text: 'Der alte Code wird sofort ungültig. Wer schon in der Familie ist, bleibt dabei.',
        confirm: 'Code erneuern',
      };
    case 'remove':
      return {
        title: `${dialog.member.name} entfernen?`,
        text: `${dialog.member.name} sieht eure Listen dann nicht mehr. Der Familiencode wird dabei erneuert, der alte ist ungültig.`,
        confirm: 'Entfernen',
      };
    case 'reset':
      return {
        title: 'Alle zurücksetzen?',
        text: 'Die häufig gekauften Artikel verschwinden bei der ganzen Familie. Eure Listen und die Abteilungen bleiben.',
        confirm: 'Zurücksetzen',
      };
    case 'leave':
      return {
        title: 'Familie verlassen?',
        text: alone
          ? 'Du bist das einzige Mitglied. Ohne den Familiencode kommt danach niemand mehr an die Listen.'
          : 'Die Listen verschwinden von diesem Gerät. Mit dem Familiencode kannst du wieder beitreten.',
        confirm: 'Verlassen',
      };
  }
}

function NameForm({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name);
  const changed = value.trim() !== '' && value.trim() !== name;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (changed) onSave(value.trim());
  };
  return (
    <form onSubmit={submit} className="mt-3 space-y-3">
      <label className="block space-y-1">
        <span className="font-medium">Dein Name</span>
        <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={30} enterKeyHint="done" className="field" />
      </label>
      {changed && (
        <button type="submit" className="btn-primary">
          Namen speichern
        </button>
      )}
    </form>
  );
}
