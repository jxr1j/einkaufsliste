import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CameraOff, Loader2, ScanBarcode, WifiOff } from 'lucide-react';
import { findBarcode, rememberBarcode } from '../data/barcodes';
import { MAX_NAME, MAX_QTY, type Entry } from '../domain/parse';
import { openCamera } from '../lib/camera';
import { isValidBarcode, lookupBarcode } from '../lib/openFoodFacts';
import { Sheet } from './Sheet';

interface Props {
  onAdd: (entry: Entry) => void;
  onClose: () => void;
}

type Phase =
  | { kind: 'starting' }
  | { kind: 'scanning' }
  | { kind: 'camera'; title: string; text: string }
  | { kind: 'looking'; code: string }
  | { kind: 'failed'; code: string; offline: boolean; text: string }
  | { kind: 'product'; code: string; name: string; note: string; hint?: string };

/** Macht aus Kamera- und Ladefehlern eine Meldung, mit der man etwas anfangen kann. */
function cameraError(e: unknown): { title: string; text: string } {
  const name = (e as { name?: string } | null)?.name ?? '';
  const manual = 'Du kannst den Barcode auch unten eintippen.';
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return {
      title: 'Kein Zugriff auf die Kamera',
      text: `Android: Einstellungen › Apps › Chrome › Berechtigungen › Kamera erlauben. iPhone: Einstellungen › Apps › Safari › Kamera auf «Erlauben». ${manual}`,
    };
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return { title: 'Keine Kamera gefunden', text: manual };
  if (name === 'NotReadableError' || name === 'AbortError')
    return { title: 'Kamera nicht verfügbar', text: `Vielleicht verwendet sie gerade eine andere App. ${manual}` };
  if (name === 'Unsupported' || name === 'NotSupportedError')
    return { title: 'Kamera nicht unterstützt', text: `Dieser Browser erlaubt hier keinen Kamerazugriff. ${manual}` };
  if (e instanceof TypeError && /import|module/i.test(e.message))
    return { title: 'Scanner nicht geladen', text: `Mit Internet nochmals versuchen. ${manual}` };
  return { title: 'Kamera startet nicht', text: manual };
}

/** Barcode-Scanner aus GymLog: zuerst auf dem Gerät nachsehen, dann bei Open Food Facts. */
export function ScanSheet({ onAdd, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const doneRef = useRef(false);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: 'starting' });
  const [manual, setManual] = useState('');
  const [manualError, setManualError] = useState(false);

  const lookup = async (code: string) => {
    const known = findBarcode(code);
    if (known) return setPhase({ kind: 'product', code, ...known });
    setPhase({ kind: 'looking', code });
    const r = await lookupBarcode(code);
    if (r.kind === 'found') setPhase({ kind: 'product', code, name: r.name.slice(0, MAX_NAME).trim(), note: r.brand.slice(0, 200) });
    else if (r.kind === 'notFound')
      setPhase({ kind: 'product', code, name: '', note: '', hint: 'Dieses Produkt ist noch nicht bekannt. Gib ihm einen Namen, dann erkennt es dieses Handy beim nächsten Mal.' });
    else
      setPhase({
        kind: 'failed',
        code,
        offline: r.kind === 'offline',
        text: r.kind === 'offline' ? 'Das Produkt kann gerade nicht nachgeschlagen werden.' : r.message,
      });
  };

  const onCode = (code: string) => {
    doneRef.current = true;
    controlsRef.current?.stop();
    controlsRef.current = null;
    navigator.vibrate?.(40);
    void lookup(code);
  };

  useEffect(() => {
    doneRef.current = false;
    let cancelled = false;
    setPhase({ kind: 'starting' });
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'Unsupported' });
        const [{ BrowserMultiFormatOneDReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ]);
        if (cancelled || doneRef.current || !videoRef.current) return;
        const hints = new Map<unknown, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8]]]);
        const reader = new BrowserMultiFormatOneDReader(hints as Map<never, never>, { delayBetweenScanAttempts: 120 });
        const { stream, release } = await openCamera();
        const video = videoRef.current;
        if (cancelled || doneRef.current || !video) return release();
        // Nicht decodeFromStream: Das würde die Kamera beim Stoppen ganz ausschalten.
        let scan: { stop: () => void } | undefined;
        controlsRef.current = {
          stop: () => {
            scan?.stop();
            video.srcObject = null;
            release();
          },
        };
        video.srcObject = stream;
        await video.play();
        if (cancelled || doneRef.current) return;
        scan = reader.scan(video, (result) => {
          if (!result || doneRef.current || cancelled) return;
          const text = result.getText();
          if (isValidBarcode(text)) onCode(text);
        });
        // Beim ersten Bild schon erkannt
        if (doneRef.current) scan.stop();
        else setPhase({ kind: 'scanning' });
      } catch (e) {
        if (cancelled || doneRef.current) return;
        controlsRef.current?.stop();
        controlsRef.current = null;
        setPhase({ kind: 'camera', ...cameraError(e) });
      }
    })();
    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
    // startet nur neu, wenn man nochmals scannen will
  }, [run]);

  const rescan = () => {
    setManual('');
    setManualError(false);
    setRun((r) => r + 1);
  };

  const submitManual = (e: FormEvent) => {
    e.preventDefault();
    const code = manual.replace(/\D/g, '');
    if (isValidBarcode(code)) onCode(code);
    else setManualError(true);
  };

  if (phase.kind === 'product') {
    return (
      <Sheet title="Produkt hinzufügen" onClose={onClose}>
        <ProductForm
          key={phase.code}
          initial={phase}
          hint={phase.hint}
          onSubmit={(entry) => {
            rememberBarcode(phase.code, { name: entry.name, note: entry.note ?? '' });
            onAdd(entry);
            onClose();
          }}
        />
        <button type="button" onClick={rescan} className="btn-secondary">
          <ScanBarcode size={22} /> Anderes Produkt scannen
        </button>
      </Sheet>
    );
  }

  const cameraVisible = phase.kind === 'starting' || phase.kind === 'scanning';

  return (
    <Sheet title="Barcode scannen" onClose={onClose}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black text-white">
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          aria-label="Kamerabild"
          className={`absolute inset-0 size-full object-cover ${cameraVisible ? '' : 'opacity-0'}`}
        />
        {cameraVisible && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
            <div className="h-2/5 w-4/5 rounded-xl border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center" role="status">
          {phase.kind === 'starting' && <span>Kamera wird gestartet …</span>}
          {phase.kind === 'looking' && (
            <>
              <Loader2 size={32} className="animate-spin" aria-hidden />
              <span>Suche Produkt …</span>
            </>
          )}
          {phase.kind === 'camera' && (
            <>
              <CameraOff size={32} aria-hidden />
              <span className="font-semibold">{phase.title}</span>
              <span className="text-sm text-stone-300">{phase.text}</span>
            </>
          )}
          {phase.kind === 'failed' && (
            <>
              <WifiOff size={32} aria-hidden />
              <span className="font-semibold">{phase.offline ? 'Keine Internetverbindung' : 'Nachschlagen fehlgeschlagen'}</span>
              <span className="text-sm text-stone-300">{phase.text}</span>
            </>
          )}
        </div>
      </div>

      {cameraVisible && <p className="muted text-center">Barcode in den Rahmen halten. Er wird automatisch erkannt.</p>}

      {phase.kind === 'failed' && (
        <>
          <button type="button" onClick={() => setPhase({ kind: 'product', code: phase.code, name: '', note: '' })} className="btn-primary">
            Namen selbst eingeben
          </button>
          <button type="button" onClick={() => void lookup(phase.code)} className="btn-secondary">
            Nochmals suchen
          </button>
        </>
      )}
      {phase.kind === 'camera' && (
        <button type="button" onClick={rescan} className="btn-secondary">
          <ScanBarcode size={22} /> Nochmals versuchen
        </button>
      )}

      {(cameraVisible || phase.kind === 'camera') && (
        <form onSubmit={submitManual} className="space-y-1">
          <label htmlFor="manual-barcode" className="font-medium">
            Oder Nummer eintippen
          </label>
          <div className="flex gap-2">
            <input
              id="manual-barcode"
              value={manual}
              onChange={(e) => {
                setManual(e.target.value);
                setManualError(false);
              }}
              inputMode="numeric"
              autoComplete="off"
              maxLength={20}
              placeholder="8 oder 13 Ziffern"
              aria-invalid={manualError}
              aria-describedby={manualError ? 'manual-barcode-error' : undefined}
              className="field min-w-0 flex-1"
            />
            <button type="submit" disabled={!manual.trim()} className="btn-secondary w-auto shrink-0">
              Suchen
            </button>
          </div>
          {manualError && (
            <p id="manual-barcode-error" role="alert" className="font-medium text-red-700 dark:text-red-300">
              Diese Nummer stimmt nicht. Bitte alle 8 oder 13 Ziffern prüfen.
            </p>
          )}
        </form>
      )}
      <p className="muted text-xs">Neue Produkte werden bei Open Food Facts nachgeschlagen. Übertragen wird nur der Barcode.</p>
    </Sheet>
  );
}

interface ProductFormProps {
  initial: { name: string; note: string };
  hint?: string;
  onSubmit: (entry: Entry) => void;
}

function ProductForm({ initial, hint, onSubmit }: ProductFormProps) {
  const [name, setName] = useState(initial.name);
  const [qty, setQty] = useState('');
  const [note, setNote] = useState(initial.note);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onSubmit({ name: name.trim(), qty: qty.trim(), note: note.trim() });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {hint && <p role="status">{hint}</p>}
      <label className="block space-y-1">
        <span className="font-medium">Artikel</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} enterKeyHint="done" className="field" />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Menge</span>
        <input
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          maxLength={MAX_QTY}
          placeholder="z. B. 2 oder 500 g"
          enterKeyHint="done"
          className="field"
        />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Notiz</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="z. B. die laktosefreie"
          enterKeyHint="done"
          className="field"
        />
      </label>
      <button type="submit" disabled={!name.trim()} className="btn-primary">
        Zur Liste hinzufügen
      </button>
    </form>
  );
}
