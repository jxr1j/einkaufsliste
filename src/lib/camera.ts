// Manche Handys fragen bei jedem Einschalten der Kamera erneut um Erlaubnis. Darum bleibt sie nach einem Scan
// kurz bereit: Wer mehrere Produkte nacheinander scannt, wird so höchstens einmal gefragt.
export const KEEP_MS = 60_000;

const CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
};

let current: Promise<MediaStream> | null = null;
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

const isLive = (stream: MediaStream) => stream.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted);

function stopNow() {
  clearTimeout(timer);
  const old = current;
  current = null;
  old?.then((stream) => stream.getTracks().forEach((t) => t.stop())).catch(() => {});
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
    current ??= navigator.mediaDevices.getUserMedia(CONSTRAINTS);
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
