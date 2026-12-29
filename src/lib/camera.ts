// Manche Handys fragen bei jedem Einschalten der Kamera erneut um Erlaubnis. Darum bleibt sie nach einem Scan
// kurz bereit: Wer mehrere Produkte nacheinander scannt, wird so höchstens einmal gefragt.
export const KEEP_MS = 60_000;

// Fokus und Zoom fehlen in den TypeScript-Typen, und nicht jedes Handy kennt sie.
interface FocusCapabilities {
  focusMode?: string[];
  zoom?: { min: number; max: number };
}

/** Mit Zoom hält man das Produkt weiter weg. Unter etwa 10 cm können viele Kameras nicht scharfstellen. */
const ZOOM = 2;
const LENS_KEY = 'einkaufsliste:camera';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const stopTracks = (stream: MediaStream) => stream.getTracks().forEach((t) => t.stop());
const capabilities = (track?: MediaStreamTrack) => (track?.getCapabilities?.() ?? {}) as FocusCapabilities;

const request = (deviceId?: ConstrainDOMString) =>
  navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      ...(deviceId ? { deviceId } : { facingMode: { ideal: 'environment' } }),
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });

function savedLens(): string | null {
  try {
    return localStorage.getItem(LENS_KEY);
  } catch {
    return null;
  }
}

function saveLens(id: string | undefined) {
  try {
    if (id) localStorage.setItem(LENS_KEY, id);
    else localStorage.removeItem(LENS_KEY);
  } catch {
    // ohne Speicher sucht die App die Linse nächstes Mal neu
  }
}

/** Nur wenn das Handy es ausdrücklich sagt. Safari meldet nichts und stellt von selbst scharf. */
function hasFixedFocus(stream: MediaStream): boolean {
  const modes = capabilities(stream.getVideoTracks()[0]).focusMode;
  return Boolean(modes?.length) && !modes!.includes('continuous');
}

let searched = false;

/** Handys mit mehreren Rückkameras geben manchmal die Weitwinkelkamera, und die hat oft keinen Autofokus. */
async function openLens(): Promise<MediaStream> {
  const saved = savedLens();
  if (saved) {
    try {
      return await request({ exact: saved });
    } catch (e) {
      if ((e as Error)?.name !== 'OverconstrainedError' && (e as Error)?.name !== 'NotFoundError') throw e;
      saveLens(undefined); // die Kennung gilt nicht mehr
    }
  }
  const first = await request();
  if (searched || !hasFixedFocus(first)) return first;
  searched = true;

  const used = first.getVideoTracks()[0].getSettings().deviceId;
  const others = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(
    (d) => d.kind === 'videoinput' && d.deviceId && d.deviceId !== used && /back|rear|rück|environment/i.test(d.label),
  );
  if (!others.length) return first;
  stopTracks(first); // Android öffnet nur eine Kamera aufs Mal
  for (const { deviceId } of others) {
    try {
      const stream = await request({ exact: deviceId });
      if (!hasFixedFocus(stream)) {
        saveLens(deviceId);
        return stream;
      }
      stopTracks(stream);
    } catch {
      // nächste versuchen
    }
  }
  return request();
}

/** Dauer-Autofokus und etwas Zoom, soweit das Handy es kann. Klappt es nicht, läuft die Kamera trotzdem. */
async function sharpen(stream: MediaStream) {
  const track = stream.getVideoTracks()[0];
  let can = capabilities(track);
  if (!can.focusMode && !can.zoom) {
    await wait(500); // manche Browser melden das erst nach dem Start
    can = capabilities(track);
  }
  const settings: Record<string, unknown> = {};
  if (can.focusMode?.includes('continuous')) settings.focusMode = 'continuous';
  if (can.zoom && can.zoom.max > 1) settings.zoom = Math.min(Math.max(ZOOM, can.zoom.min), can.zoom.max);
  if (Object.keys(settings).length && track.readyState === 'live') await apply(track, settings);
}

const apply = (track: MediaStreamTrack, settings: Record<string, unknown>) =>
  track
    .applyConstraints({ advanced: [settings as MediaTrackConstraintSet] })
    .catch((e: unknown) => console.warn('Kamera-Einstellung nicht möglich', e));

/** Einmal neu scharfstellen, wie beim Antippen in der Kamera-App. Danach wieder dauernd. */
export async function refocus(stream: MediaStream) {
  const track = stream.getVideoTracks()[0];
  const modes = capabilities(track).focusMode;
  if (!modes?.includes('single-shot')) return;
  const { zoom } = track.getSettings() as { zoom?: number };
  await apply(track, { focusMode: 'single-shot', ...(zoom ? { zoom } : {}) });
  await wait(1500);
  if (track.readyState === 'live') await sharpen(stream);
}

export const canRefocus = (stream: MediaStream) =>
  Boolean(capabilities(stream.getVideoTracks()[0]).focusMode?.includes('single-shot'));

let current: Promise<MediaStream> | null = null;
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

const isLive = (stream: MediaStream) => stream.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted);

function stopNow() {
  clearTimeout(timer);
  const old = current;
  current = null;
  old?.then(stopTracks).catch(() => {});
}

function release() {
  users--;
  if (users > 0) return;
  clearTimeout(timer);
  timer = setTimeout(stopNow, KEEP_MS);
}

/** Schaltet die Kamera ein oder nimmt die noch laufende. `release` gibt sie wieder frei. */
export async function openCamera(): Promise<{ stream: MediaStream; release: () => void }> {
  users++;
  clearTimeout(timer);
  try {
    // Das System kann die Kamera inzwischen beendet haben, z. B. wegen eines Anrufs.
    const running = current;
    if (running && !isLive(await running) && current === running) stopNow();
    current ??= openLens().then((opened) => {
      void sharpen(opened);
      return opened;
    });
    const stream = await current;
    let released = false;
    return {
      stream,
      release: () => {
        if (released) return;
        released = true;
        release();
      },
    };
  } catch (e) {
    current = null;
    users--;
    throw e;
  }
}

/** Im Hintergrund soll keine unbenutzte Kamera laufen. */
export function stopIdleCamera() {
  if (users === 0) stopNow();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.hidden && stopIdleCamera());
}
