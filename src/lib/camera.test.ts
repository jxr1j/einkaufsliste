import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEEP_MS, openCamera, stopIdleCamera } from './camera';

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
});
