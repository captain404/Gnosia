import { Injectable, inject } from '@angular/core';
import { DictionaryEntry, DictionarySourceSetting, DictionaryStats } from '../../models';
import { DictionaryRepository } from './dictionary.interface';
import { WordNetRepository } from './wordnet.repository';
import { WiktionaryRepository } from './wiktionary.repository';

@Injectable({ providedIn: 'root' })
export class CombinedDictionaryRepository implements DictionaryRepository {
  private readonly wordnet = inject(WordNetRepository);
  private readonly wiktionary = inject(WiktionaryRepository);

  async init(): Promise<void> {
    await this.wordnet.init();
  }

  async lookup(
    term: string,
    options: { sources: DictionarySourceSetting; allowRemote: boolean; signal?: AbortSignal },
  ): Promise<DictionaryEntry[]> {
    const { sources, allowRemote, signal } = options;
    const remoteRequested = allowRemote && (sources === 'wiktionary' || sources === 'both' || sources === 'auto');

    if (sources === 'wordnet') {
      return this.wordnet.lookup(term, signal);
    }

    if (sources === 'wiktionary') {
      if (!allowRemote) return [];
      return this.safeWiktionary(term, signal);
    }

    if (sources === 'both') {
      const [local, remote] = await Promise.all([
        this.wordnet.lookup(term, signal).catch(() => [] as DictionaryEntry[]),
        remoteRequested ? this.safeWiktionary(term, signal) : Promise.resolve([] as DictionaryEntry[]),
      ]);
      return [...local, ...remote];
    }

    const local = await this.wordnet.lookup(term, signal);
    if (local.length > 0 || !remoteRequested) return local;
    return this.safeWiktionary(term, signal);
  }

  async search(prefix: string, limit: number): Promise<DictionaryEntry[]> {
    return this.wordnet.search(prefix, limit);
  }

  async getStats(): Promise<DictionaryStats> {
    const [local, remote] = await Promise.all([this.wordnet.getStats(), this.wiktionary.getStats()]);
    return {
      entryCount: local.entryCount + remote.entryCount,
      version: `${local.version}; ${remote.version}`,
      sources: [...local.sources, ...remote.sources],
    };
  }

  private async safeWiktionary(term: string, signal?: AbortSignal): Promise<DictionaryEntry[]> {
    try {
      return await this.wiktionary.lookup(term, signal);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      console.warn('Wiktionary lookup unavailable; continuing with local sources.', error);
      return [];
    }
  }
}
