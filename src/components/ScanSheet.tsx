import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CameraOff, Flashlight, FlashlightOff, Loader2, Minus, Pencil, Plus, ScanBarcode, SwitchCamera, Trash2 } from 'lucide-react';
import { findBarcode, rememberBarcode } from '../data/barcodes';
import type { Item } from '../data/types';
import { MAX_NAME, type Entry } from '../domain/parse';
import { stepQty } from '../domain/quantity';
import { cameraFeatures, chooseNextLens, openCamera, refocus, setTorch, stopIdleCamera, type CameraFeatures } from '../lib/camera';
import { isValidBarcode, lookupBarcode } from '../lib/openFoodFacts';
import { Sheet } from './Sheet';
import { ToastSlot } from './Toast';

interface Props {
  items: Item[];
  /** Ein anderes Fenster liegt darüber: nicht weiterscannen. */
  paused: boolean;
  /** Setzt das Produkt auf die Liste. `existed`: Es stand schon dort. */
  onAdd: (entry: Entry) => { id: string; existed: boolean };
  onQty: (item: Item, qty: string) => void;
  onEdit: (item: Item) => void;
  onRemove: (item: Item) => void;
  onClose: () => void;
}

type Camera = { kind: 'starting' } | { kind: 'scanning' } | { kind: 'error'; title: string; text: string };

/** Was gerade zwischen zwei Scans passiert. Solange wird nichts Neues erkannt. */
type Task = { kind: 'looking' } | { kind: 'ask'; code: string; note: string; text: string; retry: boolean };

interface Row {
  id: string;
  code: string;
  existed: boolean;
}

/** So lange muss ein Strichcode aus dem Bild sein, bevor er wieder zählt. */
const SAME_CODE_MS = 2000;

const CAMERA_BUTTON = 'flex size-12 items-center justify-center rounded-full active:opacity-70';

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

/** Barcode-Scanner aus GymLog. Bleibt offen, bis man ihn schliesst: Jedes erkannte Produkt kommt direkt auf die Liste. */
export function ScanSheet({ items, paused, onAdd, onQty, onEdit, onRemove, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const alive = useRef(true);
  const busy = useRef(false);
  const lastSeen = useRef({ code: '', at: 0 });
  const [run, setRun] = useState(0);
  const [camera, setCamera] = useState<Camera>({ kind: 'starting' });
  const [task, setTask] = useState<Task | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState('');
  const [features, setFeatures] = useState<CameraFeatures | null>(null);
  const [light, setLight] = useState(false);
  const switching = useRef(false);

  const start = (next: Task) => {
    busy.current = true;
    setTask(next);
  };
  const finish = () => {
    busy.current = false;
    setTask(null);
  };

  const add = (code: string, name: string, note: string) => {
    rememberBarcode(code, { name, note });
    const { id, existed } = onAdd({ name, qty: '', note });
    setRows((old) => [old.find((r) => r.id === id) ?? { id, code, existed }, ...old.filter((r) => r.id !== id)]);
    setMessage(existed ? `«${name}» steht schon auf der Liste.` : `«${name}» hinzugefügt.`);
    finish();
  };

  const lookup = async (code: string) => {
    setMessage('');
    const known = findBarcode(code);
    if (known) return add(code, known.name, known.note);
    start({ kind: 'looking' });
    const r = await lookupBarcode(code);
    if (!alive.current) return; // inzwischen geschlossen
    if (r.kind === 'found' && r.name) return add(code, r.name.slice(0, MAX_NAME).trim(), r.brand.slice(0, 200));
    start({
      kind: 'ask',
      code,
      note: r.kind === 'found' ? r.brand.slice(0, 200) : '',
      retry: r.kind === 'offline' || r.kind === 'error',
      text:
        r.kind === 'offline'
          ? 'Keine Internetverbindung. Gib dem Produkt selbst einen Namen.'
          : r.kind === 'error'
            ? `${r.message} Gib dem Produkt selbst einen Namen.`
            : 'Dieses Produkt ist noch nicht bekannt. Gib ihm einen Namen, dann erkennt es dieses Handy beim nächsten Mal.',
    });
  };

  const onDetected = (code: string) => {
    const now = Date.now();
    const same = lastSeen.current.code === code && now - lastSeen.current.at < SAME_CODE_MS;
    if (same || !(busy.current || paused)) lastSeen.current = { code, at: now };
    if (same || busy.current || paused) return;
    navigator.vibrate?.(40);
    void lookup(code);
  };
  // Der Scanner läuft über viele Renderings hinweg und braucht immer den neusten Stand.
  const detected = useRef(onDetected);
  useEffect(() => {
    detected.current = onDetected;
  });

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    setCamera({ kind: 'starting' });
    setFeatures(null);
    setLight(false);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'Unsupported' });
        const [{ BrowserMultiFormatOneDReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ]);
        if (cancelled) return;
        const hints = new Map<unknown, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8]]]);
        const reader = new BrowserMultiFormatOneDReader(hints as Map<never, never>, {
          delayBetweenScanAttempts: 120,
          delayBetweenScanSuccess: 300,
        });
        const { stream, release } = await openCamera();
        const video = videoRef.current;
        if (cancelled || !video) return release();
        // Nicht decodeFromStream: Das würde die Kamera beim Stoppen ganz ausschalten.
        let scan: { stop: () => void } | undefined;
        stop = () => {
          stop = undefined;
          scan?.stop();
          video.srcObject = null;
          void setTorch(stream, false); // sonst leuchtet es weiter, solange die Kamera bereit bleibt
          release();
        };
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        scan = reader.scan(video, (result) => {
          const code = result?.getText();
          if (code && !cancelled && isValidBarcode(code)) detected.current(code);
        });
        setCamera({ kind: 'scanning' });
        // Was die Kamera kann, melden manche Browser erst kurz nach dem Start.
        setTimeout(() => void cameraFeatures(stream).then((f) => !cancelled && setFeatures(f)), 600);
      } catch (e) {
        if (cancelled) return;
        stop?.();
        setCamera({ kind: 'error', ...cameraError(e) });
      }
    })();

    // Gesperrtes Handy oder andere App: Das Bild friert danach oft ein, darum aus- und neu einschalten.
    let sleeping = false;
    const onVisibility = () => {
      if (document.hidden && stop) {
        sleeping = true;
        stop();
        stopIdleCamera();
      } else if (!document.hidden && sleeping) {
        sleeping = false;
        setRun((r) => r + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      stop?.();
    };
  }, [run]);

  const liveStream = () => videoRef.current?.srcObject as MediaStream | null | undefined;

  const toggleLight = async () => {
    const stream = liveStream();
    if (!stream) return;
    const ok = await setTorch(stream, !light);
    setLight(ok && !light);
    if (!ok) setMessage('Das Licht lässt sich gerade nicht einschalten.');
  };

  const switchCamera = async () => {
    const stream = liveStream();
    if (!stream || switching.current) return;
    switching.current = true;
    const lens = await chooseNextLens(stream);
    switching.current = false;
    if (!lens || !alive.current) return;
    setMessage(`Kamera ${lens.number} von ${lens.of}`);
    setRun((r) => r + 1);
  };

  const shown = rows.flatMap((row) => {
    const item = items.find((i) => i.id === row.id);
    return item ? [{ ...row, item }] : [];
  });

  // Korrigiert man den Namen, soll der nächste Scan ihn kennen.
  useEffect(() => {
    for (const { code, existed, item } of shown) {
      const known = findBarcode(code);
      if (!existed && (known?.name !== item.name || known.note !== item.note)) rememberBarcode(code, item);
    }
  });

  return (
    <Sheet title="Barcode scannen" onClose={onClose}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black text-white">
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          onClick={() => {
            const stream = liveStream();
            if (stream) void refocus(stream);
          }}
          aria-label="Kamerabild"
          className={`absolute inset-0 size-full object-cover ${camera.kind === 'error' ? 'opacity-0' : ''}`}
        />
        {camera.kind !== 'error' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
            <div className="h-2/5 w-4/5 rounded-xl border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        <div className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center ${task ? 'bg-black/60' : ''}`}>
          {camera.kind === 'error' ? (
            <>
              <CameraOff size={32} aria-hidden />
              <span className="font-semibold">{camera.title}</span>
              <span className="text-sm text-stone-300">{camera.text}</span>
            </>
          ) : task?.kind === 'looking' ? (
            <>
              <Loader2 size={32} className="animate-spin" aria-hidden />
              <span>Suche Produkt …</span>
            </>
          ) : (
            camera.kind === 'starting' && <span>Kamera wird gestartet …</span>
          )}
        </div>
        {camera.kind === 'scanning' && !task && (
          <div className="absolute right-2 bottom-2 flex gap-2">
            {features && features.lenses > 1 && (
              <button type="button" onClick={() => void switchCamera()} aria-label="Andere Kamera" className={`${CAMERA_BUTTON} bg-black/60 text-white`}>
                <SwitchCamera size={24} />
              </button>
            )}
            {features?.torch && (
              <button
                type="button"
                onClick={() => void toggleLight()}
                aria-label="Licht"
                aria-pressed={light}
                className={`${CAMERA_BUTTON} ${light ? 'bg-white text-black' : 'bg-black/60 text-white'}`}
              >
                {light ? <Flashlight size={24} /> : <FlashlightOff size={24} />}
              </button>
            )}
          </div>
        )}
      </div>

      {task?.kind === 'ask' ? (
        <AskName
          key={task.code}
          text={task.text}
          onSubmit={(name) => add(task.code, name, task.note)}
          onRetry={task.retry ? () => void lookup(task.code) : undefined}
          onSkip={finish}
        />
      ) : (
        <p role="status" className={`text-center ${message ? 'font-semibold break-words' : 'muted'}`}>
          {message || (camera.kind === 'error' ? '' : `Barcode mit 15 cm Abstand in den Rahmen halten.${features?.refocus ? ' Unscharf? Aufs Bild tippen.' : ''}`)}
        </p>
      )}
      {camera.kind === 'error' && (
        <button type="button" onClick={() => setRun((r) => r + 1)} className="btn-secondary">
          <ScanBarcode size={22} /> Nochmals versuchen
        </button>
      )}

      <ToastSlot />
      {shown.length > 0 && (
        <ul
          aria-label="Gescannte Produkte"
          className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900"
        >
          {shown.map(({ item, existed }) => (
            <ScannedRow
              key={item.id}
              item={item}
              existed={existed}
              onQty={(qty) => onQty(item, qty)}
              onEdit={() => onEdit(item)}
              onRemove={() => {
                onRemove(item);
                setMessage('');
              }}
            />
          ))}
        </ul>
      )}
      <button type="button" onClick={onClose} className={shown.length ? 'btn-primary' : 'btn-secondary'}>
        Fertig
      </button>

      {!task && <ManualCode onCode={(code) => void lookup(code)} />}
      <p className="muted text-xs">Neue Produkte werden bei Open Food Facts nachgeschlagen. Übertragen wird nur der Barcode.</p>
    </Sheet>
  );
}

interface ScannedRowProps {
  item: Item;
  existed: boolean;
  onQty: (qty: string) => void;
  onEdit: () => void;
  onRemove: () => void;
}

function ScannedRow({ item, existed, onQty, onEdit, onRemove }: ScannedRowProps) {
  const less = stepQty(item.qty, -1);
  const more = stepQty(item.qty, 1);
  // Was schon vorher auf der Liste stand, löscht man nicht aus Versehen beim Scannen.
  const removable = less === null && !existed;
  return (
    <li className="flex items-center">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`${item.name} bearbeiten`}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-2 py-2 pl-4 text-left active:bg-stone-100 dark:active:bg-stone-800"
      >
        <span className="min-w-0">
          <span className="block leading-snug font-medium break-words">{item.name}</span>
          {item.note && <span className="muted block text-sm break-words">{item.note}</span>}
        </span>
        <Pencil size={16} className="muted shrink-0" aria-hidden />
      </button>
      <button
        type="button"
        disabled={less === null && !removable}
        onClick={() => (less === null ? onRemove() : onQty(less))}
        aria-label={removable ? `${item.name} entfernen` : `${item.name}: weniger`}
        className="btn-icon disabled:opacity-30"
      >
        {removable ? <Trash2 size={20} /> : <Minus size={20} />}
      </button>
      <span className="min-w-6 text-center text-lg font-semibold">{item.qty || '1'}</span>
      <button
        type="button"
        disabled={more === null}
        onClick={() => more !== null && onQty(more)}
        aria-label={`${item.name}: mehr`}
        className="btn-icon disabled:opacity-30"
      >
        <Plus size={20} />
      </button>
    </li>
  );
}

interface AskNameProps {
  text: string;
  onSubmit: (name: string) => void;
  onRetry?: () => void;
  onSkip: () => void;
}

function AskName({ text, onSubmit, onRetry, onSkip }: AskNameProps) {
  const [name, setName] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onSubmit(name.trim());
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <p role="status">{text}</p>
      <input
        ref={input}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={MAX_NAME}
        aria-label="Name des Produkts"
        placeholder="Name des Produkts"
        autoComplete="off"
        autoCapitalize="sentences"
        enterKeyHint="done"
        className="field"
      />
      <button type="submit" disabled={!name.trim()} className="btn-primary">
        Hinzufügen
      </button>
      <div className="flex gap-2">
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-secondary">
            Nochmals suchen
          </button>
        )}
        <button type="button" onClick={onSkip} className="btn-secondary">
          Überspringen
        </button>
      </div>
    </form>
  );
}

function ManualCode({ onCode }: { onCode: (code: string) => void }) {
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = text.replace(/\D/g, '');
    if (!isValidBarcode(code)) return setInvalid(true);
    setText('');
    onCode(code);
  };

  return (
    <form onSubmit={submit} className="space-y-1">
      <label htmlFor="manual-barcode" className="font-medium">
        Oder Nummer eintippen
      </label>
      <div className="flex gap-2">
        <input
          id="manual-barcode"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setInvalid(false);
          }}
          inputMode="numeric"
          autoComplete="off"
          maxLength={20}
          placeholder="8 oder 13 Ziffern"
          aria-invalid={invalid}
          aria-describedby={invalid ? 'manual-barcode-error' : undefined}
          className="field min-w-0 flex-1"
        />
        <button type="submit" disabled={!text.trim()} className="btn-secondary w-auto shrink-0">
          Suchen
        </button>
      </div>
      {invalid && (
        <p id="manual-barcode-error" role="alert" className="font-medium text-red-700 dark:text-red-300">
          Diese Nummer stimmt nicht. Bitte alle 8 oder 13 Ziffern prüfen.
        </p>
      )}
    </form>
  );
}
