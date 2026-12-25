import { APP_CONFIG } from '../config/app-config';
import { WORDNET_SEED } from '../data/wordnet-seed';
import { db } from '../db/app-database';

export async function initializeDatabase(): Promise<void> {
  try {
    const count = await db.dictionaryEntries.count();
    if (count < WORDNET_SEED.length) {
      await db.dictionaryEntries.bulkPut(WORDNET_SEED);
    }
    await pruneExpiredData();
  } catch (error) {
    console.warn('Local database initialization failed.', error);
  }
}

export async function pruneExpiredData(now = Date.now()): Promise<void> {
  const cutoff = now - APP_CONFIG.retentionMs;
  try {
    const oldLookups = await db.lookups.where('createdAt').below(cutoff).toArray();
    const removable = oldLookups.filter((lookup) => !lookup.saved);
    const removableIds = removable.map((lookup) => lookup.id);
    if (removableIds.length > 0) {
      await db.lookups.bulkDelete(removableIds);
      for (const lookupId of removableIds) {
        const vectors = await db.vectors.where('lookupId').equals(lookupId).toArray();
        await db.vectors.bulkDelete(vectors.map((vector) => vector.id));
      }
    }
    await db.lookupCache.where('expiresAt').below(now).delete();
    await db.wiktionaryCache.where('fetchedAt').below(cutoff).delete();
    await db.embeddingCache.where('createdAt').below(cutoff).delete();

    const sessions = await db.sessions.toArray();
    for (const session of sessions) {
      const remaining = await db.lookups.where('sessionId').equals(session.id).count();
      if (remaining === 0 && session.updatedAt < cutoff) {
        await db.sessions.delete(session.id);
      }
    }
  } catch (error) {
    console.warn('Expired data pruning failed.', error);
  }
}

export async function clearCacheOnly(): Promise<void> {
  await Promise.all([
    db.lookupCache.clear(),
    db.wiktionaryCache.clear(),
    db.embeddingCache.clear(),
  ]);
}

export async function clearAllData(): Promise<void> {
  await db.delete();
  await db.open();
}

export async function estimateStorage(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  const estimate = await navigator.storage.estimate();
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
}
