import assert from 'node:assert/strict';
import { test } from 'node:test';

test('admin image upload tolerates connections slower than the generic eight-second timeout', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const originalFetch = globalThis.fetch;
  let capturedSignal: AbortSignal | undefined;

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    capturedSignal = init?.signal ?? undefined;
    // Simulate a slow upload exceeding the generic 8,000ms timeout (9,000ms)
    t.mock.timers.tick(9_000);
    assert.equal(capturedSignal?.aborted, false, 'upload request must not abort at 9,000ms');

    return new Response(
      JSON.stringify({
        success: true,
        data: { key: '2026/11/test.png', url: '/uploads/2026/11/test.png', name: 'test.png', size: 4 },
      }),
      { status: 201, headers: { 'content-type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const { adminApi } = await import('./endpoints');
    const result = await adminApi.uploads.image(new File(['test'], 'test.png', { type: 'image/png' }));
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.data.url, '/uploads/2026/11/test.png');
  } finally {
    globalThis.fetch = originalFetch;
    t.mock.timers.reset();
  }
});
