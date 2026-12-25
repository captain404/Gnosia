import Dexie, { Table } from 'dexie';
import {
  CachedLookup, DictionaryEntry, EmbeddingCacheRecord, MemoryVector, SavedEntry,
  SessionMeta, StoredLookup, WiktionaryCacheRecord,
} from '../models';

export class AppDatabase extends Dexie {
  dictionaryEntries!: Table<DictionaryEntry, string>;
  wiktionaryCache!: Table<WiktionaryCacheRecord, string>;
  sessions!: Table<SessionMeta, string>;
  lookups!: Table<StoredLookup, string>;
  vectors!: Table<MemoryVector, string>;
  savedEntries!: Table<SavedEntry, string>;
  lookupCache!: Table<CachedLookup, string>;
  embeddingCache!: Table<EmbeddingCacheRecord, string>;

  constructor() {
    super('gnosia');
    this.version(1).stores({
      dictionaryEntries: 'id, normalizedLemma, lemma, source, partOfSpeech',
      wiktionaryCache: 'term, fetchedAt',
      sessions: 'id, updatedAt',
      lookups: 'id, sessionId, createdAt, saved, label',
      vectors: 'id, sessionId, lookupId, createdAt',
      savedEntries: 'id, savedAt',
      lookupCache: 'key, expiresAt',
      embeddingCache: 'key, model, createdAt',
    });
  }
}

export const db = new AppDatabase();
