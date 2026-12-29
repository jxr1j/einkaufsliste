import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cameraFeatures, chooseNextLens, KEEP_MS, openCamera, setTorch, stopIdleCamera } from './camera';

const fakeStream = () => {
  const track = { readyState: 'live', muted: false, stop: vi.fn(() => (track.readyState = 'ended')) };
  return { track, getTracks: () => [track], getVideoTracks: () => [track] };
};
let streams: ReturnType<typeof fakeStream>[];
const getUserMedia = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  streams = [];
  getUserMedia.mockReset().mockImplementation(async () => {
    streams.push(fakeStream());
    return streams.at(-1);
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
});
afterEach(async () => {
  stopIdleCamera();
  await vi.runAllTimersAsync();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('openCamera', () => {
  it('nimmt innerhalb der Frist dieselbe Kamera, ohne neu zu fragen', async () => {
    (await openCamera()).release();
    await vi.advanceTimersByTimeAsync(KEEP_MS - 1);
    const second = await openCamera();
    await vi.advanceTimersByTimeAsync(KEEP_MS * 2);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(streams[0].track.readyState).toBe('live');
    second.release();
  });

  it('schaltet nach der Frist ab und fragt danach neu', async () => {
    const cam = await openCamera();
    cam.release();
    cam.release();
    await vi.advanceTimersByTimeAsync(KEEP_MS);
    expect(streams[0].track.readyState).toBe('ended');
    (await openCamera()).release();
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('fragt bei gleichzeitigem Öffnen nur einmal', async () => {
    const [a, b] = await Promise.all([openCamera(), openCamera()]);
    a.release();
    await vi.advanceTimersByTimeAsync(KEEP_MS * 2);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(streams[0].track.readyState).toBe('live');
    b.release();
  });

  it('ersetzt eine vom System beendete Kamera', async () => {
    (await openCamera()).release();
    streams[0].track.readyState = 'ended';
    (await openCamera()).release();
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('versucht es nach einer Ablehnung wieder', async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException('x', 'NotAllowedError'));
    await expect(openCamera()).rejects.toThrow();
    (await openCamera()).release();
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('beendet im Hintergrund nur eine unbenutzte Kamera', async () => {
    const cam = await openCamera();
    stopIdleCamera();
    await vi.advanceTimersByTimeAsync(0);
    expect(streams[0].track.readyState).toBe('live');
    cam.release();
    stopIdleCamera();
    await vi.advanceTimersByTimeAsync(0);
    expect(streams[0].track.readyState).toBe('ended');
  });

  describe('Schärfe', () => {
    const lens = (id: string, focusMode?: string[], zoom?: { min: number; max: number }, torch?: boolean) => {
      const s = fakeStream();
      return Object.assign(s, {
        track: Object.assign(s.track, {
          getCapabilities: () => ({ focusMode, zoom, torch }),
          getSettings: () => ({ deviceId: id }),
          applyConstraints: vi.fn(async () => {}),
        }),
      });
    };

    it('schaltet Dauer-Autofokus und Zoom ein', async () => {
      const main = lens('main', ['continuous', 'single-shot'], { min: 1, max: 10 });
      getUserMedia.mockResolvedValueOnce(main);
      const cam = await openCamera();
      expect(main.track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ focusMode: 'continuous', zoom: 2 }] });
      cam.release();
    });

    it('zoomt nicht weiter, als die Kamera kann, und läuft auch bei einem Fehler', async () => {
      const main = lens('main', undefined, { min: 1, max: 1.5 });
      main.track.applyConstraints.mockRejectedValueOnce(new Error('x'));
      vi.spyOn(console, 'warn').mockImplementationOnce(() => {});
      getUserMedia.mockResolvedValueOnce(main);
      const cam = await openCamera();
      expect(main.track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 1.5 }] });
      expect(cam.stream).toBe(main);
      cam.release();
    });

    it('nimmt statt einer Linse ohne Autofokus die andere Rückkamera', async () => {
      const wide = lens('wide', ['manual']);
      const main = lens('main', ['continuous']);
      const store = new Map<string, string>();
      vi.stubGlobal('localStorage', {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      });
      vi.stubGlobal('navigator', {
        mediaDevices: {
          getUserMedia,
          enumerateDevices: async () => [
            { kind: 'videoinput', deviceId: 'selfie', label: 'camera 1, facing front' },
            { kind: 'videoinput', deviceId: 'wide', label: 'camera 2, facing back' },
            { kind: 'videoinput', deviceId: 'main', label: 'camera 0, facing back' },
          ],
        },
      });
      getUserMedia.mockResolvedValueOnce(wide).mockResolvedValueOnce(main);
      const cam = await openCamera();
      expect(cam.stream).toBe(main);
      expect(wide.track.readyState).toBe('ended');
      expect(getUserMedia).toHaveBeenCalledTimes(2);
      expect(store.get('einkaufsliste:camera')).toBe('main');
      cam.release();
    });

    const twoLenses = () => {
      const store = new Map<string, string>();
      vi.stubGlobal('localStorage', {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      });
      vi.stubGlobal('navigator', {
        mediaDevices: {
          getUserMedia,
          enumerateDevices: async () => [
            { kind: 'videoinput', deviceId: 'a', label: 'Rückkamera' },
            { kind: 'videoinput', deviceId: 'selfie', label: 'Frontkamera' },
            { kind: 'videoinput', deviceId: 'b', label: 'Ultra-Weitwinkelkamera auf der Rückseite' },
          ],
        },
      });
      return store;
    };
    const asStream = (s: unknown) => s as MediaStream;

    it('schaltet das Licht, ohne Fokus und Zoom zu verlieren', async () => {
      const main = lens('main', ['continuous'], { min: 1, max: 4 }, true);
      getUserMedia.mockResolvedValueOnce(main);
      const cam = await openCamera();
      expect(await setTorch(cam.stream, true)).toBe(true);
      expect(main.track.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ focusMode: 'continuous', zoom: 2, torch: true }] });
      await setTorch(cam.stream, false);
      expect(main.track.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ focusMode: 'continuous', zoom: 2, torch: false }] });
      cam.release();
    });

    it('wechselt reihum nur zwischen den Rückkameras und merkt sich die Wahl', async () => {
      const store = twoLenses();
      const [a, b] = [lens('a', undefined, { min: 1, max: 1 }), lens('b', undefined, { min: 1, max: 1 })];
      getUserMedia.mockResolvedValueOnce(a).mockResolvedValueOnce(b);
      const first = await openCamera();
      expect(await cameraFeatures(first.stream)).toEqual({ refocus: false, torch: false, lenses: 2 });
      expect(await chooseNextLens(first.stream)).toEqual({ number: 2, of: 2 });
      first.release();
      const second = await openCamera();
      expect(a.track.readyState).toBe('ended');
      expect(second.stream).toBe(b);
      expect(getUserMedia.mock.lastCall![0].video.deviceId).toEqual({ exact: 'b' });
      expect(await chooseNextLens(asStream(b))).toEqual({ number: 1, of: 2 });
      expect(store.get('einkaufsliste:camera')).toBe('a');
      second.release();
    });

    it('fällt auf die übliche Kamera zurück, wenn die gemerkte nicht startet', async () => {
      const store = twoLenses();
      store.set('einkaufsliste:camera', 'weg');
      const main = lens('a', undefined, { min: 1, max: 1 });
      getUserMedia.mockRejectedValueOnce(new DOMException('x', 'NotReadableError')).mockResolvedValueOnce(main);
      const cam = await openCamera();
      expect(cam.stream).toBe(main);
      expect(store.has('einkaufsliste:camera')).toBe(false);
      cam.release();
    });
  });
});
