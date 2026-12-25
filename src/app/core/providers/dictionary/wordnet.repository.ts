import { Injectable } from '@angular/core';
import { db } from '../../db/app-database';
import { WORDNET_SEED, WORDNET_STATS } from '../../data/wordnet-seed';
import { DictionaryEntry, DictionaryStats } from '../../models';
import { cleanDictionaryTerm, morphologicalVariants } from '../../services/normalizer';
import { DictionarySourceAdapter } from './dictionary.interface';

@Injectable({ providedIn: 'root' })
export class WordNetRepository implements DictionarySourceAdapter {
  readonly source = 'wordnet' as const;

  async init(): Promise<void> {
    const count = await db.dictionaryEntries.where('source').equals('wordnet').count();
    if (count < WORDNET_SEED.length) {
      await db.dictionaryEntries.bulkPut(WORDNET_SEED);
    }
  }

  async lookup(term: string, signal?: AbortSignal): Promise<DictionaryEntry[]> {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const variants = morphologicalVariants(term);
    const found = new Map<string, DictionaryEntry>();
    for (const variant of variants) {
      const entries = await db.dictionaryEntries.where('normalizedLemma').equals(variant).toArray();
      for (const entry of entries) found.set(entry.id, entry);
      if (found.size > 0) break;
    }
    return [...found.values()].sort((a, b) => a.partOfSpeech.localeCompare(b.partOfSpeech));
  }

  async search(prefix: string, limit: number): Promise<DictionaryEntry[]> {
    const normalized = cleanDictionaryTerm(prefix);
    if (!normalized) return [];
    return db.dictionaryEntries
      .where('normalizedLemma')
      .startsWith(normalized)
      .limit(limit)
      .toArray();
  }

  async getStats(): Promise<DictionaryStats> {
    const entryCount = await db.dictionaryEntries.where('source').equals('wordnet').count();
    return {
      entryCount,
      version: WORDNET_STATS.version,
      sources: [WORDNET_STATS.attribution],
    };
  }
}
