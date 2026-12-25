import { describe, expect, it } from 'vitest';
import { buildCacheKey } from './lookup-cache.service';

describe('cache key', () => {
  it('is deterministic regardless of context ID ordering', async () => {
    const a = await buildCacheKey({
      normalizedText: 'bank', label: 'single_word', chosenSenseId: 's1',
      provider: 'openrouter', model: 'm1', contextIds: ['b', 'a'], promptVersion: 'v1',
    });
    const b = await buildCacheKey({
      normalizedText: 'bank', label: 'single_word', chosenSenseId: 's1',
      provider: 'openrouter', model: 'm1', contextIds: ['a', 'b'], promptVersion: 'v1',
    });
    expect(a).toBe(b);
  });

  it('changes when the model, sense, or prompt version changes', async () => {
    const base = {
      normalizedText: 'bank', label: 'single_word', chosenSenseId: 's1',
      provider: 'openrouter', model: 'm1', contextIds: ['a'], promptVersion: 'v1',
    };
    const first = await buildCacheKey(base);
    expect(await buildCacheKey({ ...base, model: 'm2' })).not.toBe(first);
    expect(await buildCacheKey({ ...base, chosenSenseId: 's2' })).not.toBe(first);
    expect(await buildCacheKey({ ...base, promptVersion: 'v2' })).not.toBe(first);
  });
});
