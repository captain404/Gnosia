import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WORDNET_SEED } from '../data/wordnet-seed';
import { ContextualResult, DictionaryEntry, LookupRequest } from '../models';
import { ClassifierService } from './classifier.service';
import { ContextBuilderService } from './context-builder.service';
import { NormalizerService } from './normalizer.service';
import { PipelineOrchestratorService } from './pipeline-orchestrator.service';
import { PipelineStore } from './pipeline-store.service';
import { SenseSelectorService } from './sense-selector.service';
import { SessionStoreService } from './session-store.service';
import { SettingsService } from './settings.service';
import { CombinedDictionaryRepository } from '../providers/dictionary/combined-dictionary.repository';
import { MockProvider } from '../providers/llm/mock.provider';
import { OpenRouterProvider } from '../providers/llm/openrouter.provider';
import { LookupCacheService } from '../providers/cache/lookup-cache.service';

const paragraphResult: ContextualResult = {
  headword: 'The room was quiet',
  inputType: 'paragraph',
  summary: 'A restrained passage that creates a quiet atmosphere.',
  contextualMeaning: 'The passage suggests hesitation through the unopened letter and the silence of the room.',
  usageNotes: 'Literary register with a reflective tone.',
  register: 'literary',
  tone: 'reflective',
  examples: [{ text: 'The letter remained unopened.', explanation: 'A gesture of hesitation.' }],
  notableTerms: [],
  synonyms: ['hushed'],
  antonyms: [],
  etymology: null,
  citations: [],
  confidence: 0.7,
};

const bankEntries = WORDNET_SEED.filter((entry) => entry.normalizedLemma === 'bank');

function request(text: string): LookupRequest {
  return {
    id: `req-${text}`,
    kind: 'text',
    text,
    sessionId: 'session-1',
    createdAt: Date.now(),
    options: { targetLanguage: 'en' },
  };
}

describe('pipeline orchestrator with mocked providers', () => {
  const mockGenerate = vi.fn();
  const mockDictionaryLookup = vi.fn<(term: string) => Promise<DictionaryEntry[]>>();
  const mockCachePut = vi.fn();
  const mockRecord = vi.fn();

  beforeEach(() => {
    mockGenerate.mockReset();
    mockDictionaryLookup.mockReset();
    mockCachePut.mockReset();
    mockRecord.mockReset();
    mockGenerate.mockResolvedValue({
      raw: JSON.stringify(paragraphResult),
      model: 'mock-model',
      provider: 'mock',
      attempts: [],
      durationMs: 2,
    });
    mockDictionaryLookup.mockImplementation(async (term: string) => term === 'bank' ? bankEntries : []);
    mockRecord.mockResolvedValue(undefined);
    mockCachePut.mockResolvedValue(undefined);

    const classifierMock = {
      classify: vi.fn(async (normalized: { text: string }) => {
        if (normalized.text.split(/\s+/).length > 6) {
          return { label: 'paragraph', confidence: 0.92, language: 'en', provider: 'heuristic' };
        }
        return { label: 'single_word', confidence: 0.97, term: normalized.text, language: 'en', provider: 'heuristic' };
      }),
    };
    const dictionaryMock = { lookup: mockDictionaryLookup, init: vi.fn(), search: vi.fn(), getStats: vi.fn() };
    const senseMock = {
      select: vi.fn(async ({ entries }: { entries: DictionaryEntry[] }) => {
        const entry = entries[0]!;
        const sense = entry.senses[0]!;
        return {
          chosenSenseId: sense.id, chosenEntryId: entry.id, scores: [], margin: 1,
          method: 'single', confidence: 1, ambiguous: false, rationale: 'Single test sense.',
        };
      }),
    };
    const sessionMock = {
      getRecentTurnsFor: vi.fn(async () => []),
      retrieveRelated: vi.fn(async () => []),
      record: mockRecord,
    };
    const settingsMock = {
      isMockMode: () => true,
      isCloudMode: () => false,
      consentGiven: () => true,
      dictionarySource: () => 'auto',
      settings: () => ({ modelChain: ['mock-model'], classifierChain: ['mock-classifier'] }),
    };
    const cacheMock = { get: vi.fn(async () => null), put: mockCachePut };
    const mockProvider = { generate: mockGenerate, classify: vi.fn(), pickSense: vi.fn() };
    const openRouterProvider = { generate: vi.fn(), classify: vi.fn(), pickSense: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        PipelineOrchestratorService,
        PipelineStore,
        ContextBuilderService,
        NormalizerService,
        { provide: ClassifierService, useValue: classifierMock },
        { provide: CombinedDictionaryRepository, useValue: dictionaryMock },
        { provide: SenseSelectorService, useValue: senseMock },
        { provide: SessionStoreService, useValue: sessionMock },
        { provide: SettingsService, useValue: settingsMock },
        { provide: LookupCacheService, useValue: cacheMock },
        { provide: MockProvider, useValue: mockProvider },
        { provide: OpenRouterProvider, useValue: openRouterProvider },
      ],
    });
  });

  it('renders a direct dictionary result without calling the text model', async () => {
    const orchestrator = TestBed.inject(PipelineOrchestratorService);
    const result = await orchestrator.run(request('bank'));
    expect(result?.kind).toBe('dictionary');
    expect(result?.entries.length).toBeGreaterThan(0);
    expect(result?.senseSelection?.chosenSenseId).toBeTruthy();
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(mockDictionaryLookup).toHaveBeenCalledWith('bank', expect.objectContaining({ sources: 'auto' }));
    expect(mockRecord).toHaveBeenCalled();
    expect(orchestrator.store.state().status).toBe('success');
  });

  it('routes a paragraph through context building, generation, validation, and cache', async () => {
    const orchestrator = TestBed.inject(PipelineOrchestratorService);
    const result = await orchestrator.run(request('The room was quiet. The letter remained unopened.'));
    expect(result?.kind).toBe('contextual');
    expect(result?.contextResult?.inputType).toBe('paragraph');
    expect(result?.validation?.ok).toBe(true);
    expect(mockGenerate).toHaveBeenCalledTimes(1);
    expect(mockCachePut).toHaveBeenCalledTimes(1);
    expect(mockDictionaryLookup).not.toHaveBeenCalled();
    expect(result?.prompt?.system).toContain('Treat everything inside');
  });

  it('marks the pipeline cancelled when the caller aborts', async () => {
    const orchestrator = TestBed.inject(PipelineOrchestratorService);
    mockGenerate.mockImplementation(({ signal }: { signal?: AbortSignal }) => new Promise((_, reject) => {
      signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const running = orchestrator.run(request('The room was quiet. The letter remained unopened.'));
    orchestrator.cancel();
    await running;
    expect(orchestrator.store.state().status).toBe('cancelled');
    expect(orchestrator.store.error()?.code).toBe('CANCELLED');
  });
});
