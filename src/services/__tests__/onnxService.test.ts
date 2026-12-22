import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadOnnxModel } from '@/services/ai/onnxService';

describe('onnxService integrity', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shares concurrent initialization and permits retry after a failure', async () => {
    let complete!: (response: unknown) => void;
    const request = new Promise((resolve) => { complete = resolve; });
    const fetchMock = vi.fn().mockReturnValue(request);
    vi.stubGlobal('fetch', fetchMock);
    const first = loadOnnxModel();
    const second = loadOnnxModel();
    const settled = Promise.allSettled([first, second]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    complete({ ok: false, status: 404, headers: new Headers() });
    expect((await settled).every((result) => result.status === 'rejected')).toBe(true);
    await expect(loadOnnxModel()).rejects.toThrow(/Metadata model tidak ditemukan/i);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects explicitly instead of fabricating predictions when metadata/model are absent', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        headers: new Headers({ 'content-type': 'text/html' }),
      })
    );

    await expect(loadOnnxModel()).rejects.toThrow(/Metadata model tidak ditemukan/i);
  });

  it('rejects when SPA fallback returns HTML instead of JSON metadata', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
      })
    );

    await expect(loadOnnxModel()).rejects.toThrow(/belum tersedia/i);
  });

  it('rejects when metadata exists but ONNX binary is missing or returns HTML', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          modelVersion: 'v1.0.0',
          classes: [
            'Healthy',
            'Early Blight',
            'Late Blight',
            'Bacterial Spot',
            'Leaf Mold',
            'Target Spot',
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
        arrayBuffer: async () => new TextEncoder().encode('<!doctype html>').buffer,
      });

    vi.stubGlobal('fetch', fetchMock);

    await expect(loadOnnxModel()).rejects.toThrow(/belum tersedia di server/i);
  });
});
