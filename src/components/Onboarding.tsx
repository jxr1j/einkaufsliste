import { useState, type FormEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { foundFamily, joinFamily, UserError } from '../data/family';
import { savedName, type Session } from '../data/session';
import { formatCode, isValidCode, normalizeCode } from '../domain/family-code';
import { copyText } from '../lib/clipboard';
import { isInstalled, isIos } from '../lib/platform';
import { InstallHint } from './InstallHint';

interface Props {
  notice: string | null;
  inviteCode: string;
  onDone: (session: Session, founded: boolean) => void;
}

export function Onboarding({ notice, inviteCode, onDone }: Props) {
  const [step, setStep] = useState<'name' | 'choose' | 'join'>('name');
  const [name, setName] = useState(savedName);
  const [code, setCode] = useState(inviteCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<Session>, founded: boolean) => {
    setBusy(true);
    setError('');
    try {
      onDone(await action(), founded);
    } catch (err) {
      setError(err instanceof UserError ? err.message : 'Das hat nicht geklappt. Bitte nochmals versuchen.');
      setBusy(false);
    }
  };

  const submitName = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) setStep(inviteCode ? 'join' : 'choose');
  };

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidCode(code)) {
      setError(
        code.length < 12
          ? 'Der Code hat 12 Zeichen. Es fehlen noch welche.'
          : 'Der Code stimmt so nicht. Er enthält nie 0, 1, I, L oder O.',
      );
      return;
    }
    void run(() => joinFamily(name.trim(), code), false);
  };

  return (
    <main className="mx-auto h-full max-w-lg space-y-5 overflow-y-auto p-5 pt-safe pb-safe">
      <h1 className="pt-6 text-3xl font-bold">Einkaufsliste</h1>
      {notice && <p className="rounded-2xl bg-amber-100 p-4 text-amber-950 dark:bg-amber-950 dark:text-amber-100">{notice}</p>}

      {step === 'name' && (
        <form onSubmit={submitName} className="space-y-4">
          <label className="block space-y-2">
            <span className="text-xl font-semibold">Wie heisst du?</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="next"
              placeholder="Dein Name"
              className="field"
            />
          </label>
          <p className="muted">So sieht deine Familie, wer etwas auf die Liste gesetzt hat.</p>
          <button type="submit" disabled={!name.trim()} className="btn-primary">
            Weiter
          </button>
        </form>
      )}

      {step === 'choose' && (
        <div className="space-y-4">
          <p className="text-xl font-semibold">Hallo {name.trim()}!</p>
          <button type="button" disabled={busy} onClick={() => setStep('join')} className="btn-primary">
            Mit Code beitreten
          </button>
          <p className="muted">Jemand aus deiner Familie nutzt die App schon und hat dir einen Code gegeben.</p>
          <button type="button" disabled={busy} onClick={() => void run(() => foundFamily(name.trim()), true)} className="btn-secondary">
            {busy ? 'Einen Moment …' : 'Familie gründen'}
          </button>
          <p className="muted">Du bist die erste Person. Du bekommst einen Code für die anderen.</p>
        </div>
      )}

      {step === 'join' && (
        <form onSubmit={submitCode} className="space-y-4">
          {isIos && !isInstalled && <SafariNotice code={isValidCode(code) ? code : ''} />}
          <label className="block space-y-2">
            <span className="text-xl font-semibold">Familiencode</span>
            <input
              value={formatCode(code)}
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              placeholder="XXXX-XXXX-XXXX"
              className="field font-mono tracking-wide"
            />
          </label>
          <p className="muted">Du findest ihn in der App eines Familienmitglieds unter Einstellungen.</p>
          <button type="submit" disabled={busy || !code} className="btn-primary">
            {busy ? 'Einen Moment …' : 'Beitreten'}
          </button>
        </form>
      )}

      {error && <p role="alert" className="font-medium text-red-700 dark:text-red-300">{error}</p>}
      {step !== 'name' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setError('');
            setStep(step === 'join' && !inviteCode ? 'choose' : 'name');
          }}
          className="btn text-green-800 dark:text-green-400"
        >
          Zurück
        </button>
      )}
      {step === 'name' && <InstallHint />}
    </main>
  );
}

/** iOS trennt den Speicher von Safari und installierten Apps: Ein Beitritt hier gilt dort nicht. */
function SafariNotice({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="space-y-3 rounded-2xl bg-amber-100 p-4 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
      <h2 className="text-lg font-semibold">Zuerst die App installieren</h2>
      <p>
        Safari und die installierte App merken sich Dinge getrennt. Tippe unten auf «Teilen», dann auf «Zum Home-Bildschirm».
        Öffne danach die neue App und gib den Code dort ein.
      </p>
      {code && (
        <button
          type="button"
          onClick={() => void copyText(formatCode(code)).then(setCopied)}
          className="btn bg-amber-200 dark:bg-amber-900"
        >
          {copied ? <Check /> : <Copy />} {copied ? 'Code kopiert' : 'Code kopieren'}
        </button>
      )}
    </section>
  );
}
