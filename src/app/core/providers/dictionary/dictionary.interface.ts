import { DictionaryEntry, DictionarySourceSetting, DictionaryStats } from '../../models';

export interface DictionarySourceAdapter {
  readonly source: 'wordnet' | 'wiktionary';
  init(): Promise<void>;
  lookup(term: string, signal?: AbortSignal): Promise<DictionaryEntry[]>;
  search?(prefix: string, limit: number): Promise<DictionaryEntry[]>;
  getStats(): Promise<DictionaryStats>;
}

export interface DictionaryRepository {
  init(): Promise<void>;
  lookup(term: string, options: { sources: DictionarySourceSetting; allowRemote: boolean; signal?: AbortSignal }): Promise<DictionaryEntry[]>;
  search(prefix: string, limit: number): Promise<DictionaryEntry[]>;
  getStats(): Promise<DictionaryStats>;
}
