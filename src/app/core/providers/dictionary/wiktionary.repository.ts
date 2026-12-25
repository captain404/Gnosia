import { Injectable } from '@angular/core';
import { APP_CONFIG } from '../../config/app-config';
import { db } from '../../db/app-database';
import { DictionaryEntry, DictionarySense, DictionaryStats } from '../../models';
import { cleanDictionaryTerm } from '../../services/normalizer';
import { DictionarySourceAdapter } from './dictionary.interface';

interface WiktionaryDefinition {
  definition?: string;
  parsedExamples?: Array<{ example?: string }>;
  examples?: string[];
}

interface WiktionaryPosGroup {
  partOfSpeech?: string;
  language?: string;
  definitions?: WiktionaryDefinition[];
}

type WiktionaryResponse = Record<string, WiktionaryPosGroup[]>;

const LICENSE = 'Wiktionary content is available under CC BY-SA 4.0.';
const ATTRIBUTION = 'Wiktionary, the free dictionary (Wikimedia Foundation).';

function stripHtml(value: string): string {
  const withBreaks = value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  const textarea = typeof document !== 'undefined' ? document.createElement('textarea') : null;
  if (textarea) {
    textarea.innerHTML = withBreaks;
    return textarea.value.replace(/\s+/g, ' ').trim();
  }
  return withBreaks
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

@Injectable({ providedIn: 'root' })
export class WiktionaryRepository implements DictionarySourceAdapter {
  readonly source = 'wiktionary' as const;

  async init(): Promise<void> {
    // Dictionary entries are fetched lazily and cached in IndexedDB.
  }

  async lookup(term: string, signal?: AbortSignal): Promise<DictionaryEntry[]> {
    const normalized = cleanDictionaryTerm(term);
    if (!normalized || /\s/.test(normalized)) return [];

    const cached = await db.wiktionaryCache.get(normalized);
    if (cached && Date.now() - cached.fetchedAt < APP_CONFIG.evidenceTtlMs) {
      return cached.entries;
    }

    const url = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(normalized)}`;
    let response: Response;
    try {
      response = await fetch(url, {
        signal,
        headers: { Accept: 'application/json' },
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new Error('Wiktionary could not be reached.');
    }

    if (response.status === 404) {
      await db.wiktionaryCache.put({ term: normalized, entries: [], fetchedAt: Date.now() });
      return [];
    }
    if (!response.ok) {
      throw new Error(`Wiktionary request failed (${response.status}).`);
    }

    const body = (await response.json()) as WiktionaryResponse;
    const entries = this.mapResponse(normalized, body);
    await db.wiktionaryCache.put({ term: normalized, entries, fetchedAt: Date.now() });
    return entries;
  }

  async getStats(): Promise<DictionaryStats> {
    const entryCount = await db.wiktionaryCache.count();
    return { entryCount, version: 'Live English Wiktionary REST API', sources: [ATTRIBUTION] };
  }

  private mapResponse(term: string, body: WiktionaryResponse): DictionaryEntry[] {
    const groups = body['en'];
    if (!Array.isArray(groups) || groups.length === 0) return [];

    return groups.map((group, groupIndex): DictionaryEntry => {
      const definitions = Array.isArray(group.definitions) ? group.definitions : [];
      const senses: DictionarySense[] = definitions.slice(0, 12).map((definition, index) => {
        const examples = [
          ...(definition.parsedExamples ?? []).map((example) => stripHtml(example.example ?? '')),
          ...(definition.examples ?? []).map((example) => stripHtml(example)),
        ].filter(Boolean);
        return {
          id: `wikt-${term}-${groupIndex}-${index}`,
          gloss: stripHtml(definition.definition ?? 'No definition available.'),
          examples: examples.slice(0, 3),
          synonyms: [],
          antonyms: [],
          frequencyRank: groupIndex * 100 + index,
        };
      }).filter((sense) => sense.gloss.length > 0);

      const partOfSpeech = group.partOfSpeech || 'unknown';
      return {
        id: `wikt-${term}-${groupIndex}-${partOfSpeech.replace(/\s+/g, '-')}`,
        lemma: term,
        normalizedLemma: term,
        partOfSpeech,
        senses,
        source: 'wiktionary',
        license: LICENSE,
        attribution: ATTRIBUTION,
        sourceUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(term)}`,
      };
    }).filter((entry) => entry.senses.length > 0);
  }
}
