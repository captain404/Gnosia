import { Injectable, inject } from '@angular/core';
import { APP_CONFIG } from '../config/app-config';
import { LookupRequest, LookupResult, PipelineError } from '../models';
import { CombinedDictionaryRepository } from '../providers/dictionary/combined-dictionary.repository';
import { OpenRouterProvider } from '../providers/llm/openrouter.provider';
import { MockProvider } from '../providers/llm/mock.provider';
import { ProviderError, mapProviderError } from '../providers/provider-error';
import { buildCacheKey, LookupCacheService } from '../providers/cache/lookup-cache.service';
import { ContextBuilderService } from './context-builder.service';
import { ClassifierService } from './classifier.service';
import { NormalizerService } from './normalizer.service';
import { PipelineStore } from './pipeline-store.service';
import { SenseSelectorService } from './sense-selector.service';
import { SessionStoreService } from './session-store.service';
import { SettingsService } from './settings.service';
import {
  buildValidationReport, formatIssuesForRepair, parseModelJson, validateContextResult,
} from '../validation/validator';
import { ContextualResult, StageId } from '../models';

export interface RunOptions {
  bypassCache?: boolean;
  forceCloud?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PipelineOrchestratorService {
  private readonly normalizer = inject(NormalizerService);
  private readonly classifier = inject(ClassifierService);
  private readonly dictionary = inject(CombinedDictionaryRepository);
  private readonly senseSelector = inject(SenseSelectorService);
  private readonly contextBuilder = inject(ContextBuilderService);
  private readonly openrouter = inject(OpenRouterProvider);
  private readonly mock = inject(MockProvider);
  private readonly cache = inject(LookupCacheService);
  private readonly sessions = inject(SessionStoreService);
  private readonly settings = inject(SettingsService);
  readonly store = inject(PipelineStore);

  private controller: AbortController | null = null;

  cancel(): void {
    this.controller?.abort();
    this.controller = null;
  }

  async run(request: LookupRequest, options: RunOptions = {}): Promise<LookupResult | null> {
    this.cancel();
    const controller = new AbortController();
    this.controller = controller;
    const signal = controller.signal;
    this.store.start();
    this.store.setRequest(request);

    try {
      const normalized = await this.measure('normalize', async () => {
        this.store.stageStart('normalize');
        const value = this.normalizer.normalize(request.text);
        if (!value.text) {
          throw new ProviderError('EMPTY_INPUT', 'No input text.', { provider: 'local', retryable: false });
        }
        return value;
      }, signal);
      this.store.setNormalized(normalized);
      this.store.stageDone('normalize', `${normalized.tokens.length} tokens · ${normalized.language.toUpperCase()}`);

      const classification = await this.measure('classify', async () => {
        this.store.stageStart('classify');
        return this.classifier.classify(normalized, false, signal, options.forceCloud ?? request.options.forceCloud ?? false);
      }, signal);
      this.store.setClassification(classification);
      this.store.stageDone('classify', `${classification.label.replace('_', ' ')} · ${(classification.confidence * 100).toFixed(0)}%`);

      const shouldLookup = classification.label === 'single_word'
        || (classification.label !== 'paragraph' && normalized.tokens.length <= 6);
      let entries = [] as Awaited<ReturnType<CombinedDictionaryRepository['lookup']>>;

      if (shouldLookup) {
        entries = await this.measure('dictionary', async () => {
          this.store.stageStart('dictionary', 'Checking local and remote dictionary sources');
          const result = await this.dictionary.lookup(normalized.text, {
            sources: this.settings.dictionarySource(),
            allowRemote: this.settings.dictionarySource() === 'both'
              || this.settings.dictionarySource() === 'wiktionary'
              || !this.settings.isMockMode(),
            signal,
          });
          return result;
        }, signal);
        this.store.setEntries(entries);
        const sources = [...new Set(entries.map((entry) => entry.source))].join(' + ');
        this.store.stageDone('dictionary', entries.length > 0 ? `${entries.length} entries · ${sources}` : 'No entry found');
      } else {
        this.store.skipStage('dictionary', 'Paragraph mode uses context');
      }
      this.checkAbort(signal);

      if (classification.label !== 'single_word') {
        this.store.skipStage('sense', 'Sense selection is only used for single-word dictionary lookups');
      } else if (entries.length === 0) {
        this.store.skipStage('sense', 'No local dictionary entry');
      }

      if (classification.label === 'single_word' && entries.length > 0) {
        const selection = await this.measure('sense', async () => {
          this.store.stageStart('sense');
          return this.senseSelector.select({
            entries,
            normalized,
            recentTurns: await this.sessions.getRecentTurnsFor(request.sessionId),
            signal,
            allowCloud: this.settings.isCloudMode() && this.settings.consentGiven(),
          });
        }, signal);
        this.store.setSenseSelection(selection);
        this.store.stageDone('sense', selection.chosenSenseId
          ? `${selection.method} · ${(selection.confidence * 100).toFixed(0)}% confidence`
          : 'Manual sense choice needed');
        this.store.skipStage('context', 'Direct dictionary path');
        this.store.skipStage('generate', 'No LLM needed');
        this.store.skipStage('validate', 'Dictionary facts only');

        const provider = entries.some((entry) => entry.source === 'wiktionary') ? 'WordNet + Wiktionary' : 'WordNet';
        const now = Date.now();
        const result: LookupResult = {
          id: request.id,
          requestId: request.id,
          sessionId: request.sessionId,
          kind: 'dictionary',
          normalized,
          classification,
          entries,
          senseSelection: selection,
          provider,
          usedCache: false,
          createdAt: now,
          timings: { ...this.store.state().timings },
        };
        this.store.stageStart('render');
        this.store.stageDone('render', 'Dictionary card ready');
        this.store.succeed({ ...result, timings: { ...this.store.state().timings } }, false);
        await this.safeRecord(request, result);
        return result;
      }

      const contextBundle = await this.measure('context', async () => {
        this.store.stageStart('context', 'Retrieving related lookups');
        const recentTurns = await this.sessions.getRecentTurnsFor(request.sessionId);
        const retrieved = await this.sessions.retrieveRelated(request.sessionId, normalized.text, request.id, signal);
        return this.contextBuilder.build({
          normalized,
          classification,
          entries,
          recentTurns,
          retrievedLookups: retrieved,
        });
      }, signal);
      this.store.stageDone('context', `${contextBundle.retrievedLookups.length} related lookups · ~${contextBundle.tokenEstimate} tokens`);

      const useMock = this.settings.isMockMode();
      const providerName = useMock ? 'mock' : 'openrouter';
      const modelKey = useMock ? 'mock-deterministic-v1' : this.settings.settings().modelChain.join(',');
      const cacheKey = await buildCacheKey({
        normalizedText: normalized.text,
        label: classification.label,
        ...(contextBundle.senseSelection?.chosenSenseId ? { chosenSenseId: contextBundle.senseSelection.chosenSenseId } : {}),
        provider: providerName,
        model: modelKey,
        contextIds: contextBundle.retrievedLookups.map((lookup) => lookup.lookupId),
        promptVersion: APP_CONFIG.promptVersion,
      });

      if (!options.bypassCache) {
        const cached = await this.cache.get(cacheKey);
        if (cached) {
          const fresh: LookupResult = {
            ...cached,
            id: request.id,
            requestId: request.id,
            sessionId: request.sessionId,
            createdAt: Date.now(),
            normalized,
            classification,
            usedCache: true,
            timings: { ...this.store.state().timings },
          };
          this.store.skipStage('generate', 'Cached result');
          this.store.skipStage('validate', 'Cached validated result');
          this.store.stageStart('render');
          this.store.stageDone('render', 'Cached card ready');
          this.store.succeed(fresh, true);
          await this.safeRecord(request, fresh);
          return fresh;
        }
      }

      if (!useMock && !this.settings.consentGiven()) {
        throw new ProviderError('CONSENT_REQUIRED', 'Cloud consent is required before sending text to OpenRouter.', {
          provider: 'openrouter',
          retryable: false,
        });
      }

      this.store.stageStart('generate', useMock ? 'Mock mode: generating offline demo result' : 'Calling OpenRouter provider chain');
      const provider = useMock ? this.mock : this.openrouter;
      let attempt = 0;
      let raw = '';
      let model = '';
      let providerId = '';
      let durationMs = 0;
      let issues: ReturnType<typeof validateContextResult>['issues'] = [];
      let parsedResult: ContextualResult | undefined;

      const grounding = {
        inputText: normalized.text,
        label: classification.label,
        dictionaryEntryIds: entries.map((entry) => entry.id),
        dictionarySenseIds: entries.flatMap((entry) => entry.senses.map((sense) => sense.id)),
        allowedSourceUrls: entries.map((entry) => entry.sourceUrl).filter((url): url is string => !!url),
        dictionaryDataAvailable: entries.length > 0,
      };

      for (attempt = 1; attempt <= 2; attempt += 1) {
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
        const generated = await provider.generate({
          context: contextBundle,
          signal,
          ...(attempt === 2 ? {
            repair: {
              rawOutput: raw,
              issues: formatIssuesForRepair(issues.filter((issue) => issue.severity === 'error')),
            },
          } : {}),
        });
        raw = generated.raw;
        model = generated.model;
        providerId = generated.provider;
        durationMs = generated.durationMs;
        const validation = validateContextResult(parseModelJson(raw), grounding);
        issues = validation.issues;
        parsedResult = validation.result;
        if (validation.result && !validation.issues.some((issue) => issue.severity === 'error')) {
          break;
        }
      }

      attempt = Math.min(attempt, 2);
      this.store.stageDone('generate', model ? `${providerId} · ${model}` : 'No model response');

      const validationReport = buildValidationReport(issues, {
        provider: providerId,
        model,
        attempt,
        durationMs,
      });
      this.store.stageStart('validate');
      if (!parsedResult || !validationReport.ok) {
        this.store.stageDone('validate', 'Validation failed after repair');
        throw new ProviderError('INVALID_OUTPUT', 'The model output did not pass validation.', {
          provider: providerId,
          model,
          retryable: true,
        });
      }
      this.store.stageDone('validate', validationReport.issues.length === 0
        ? 'Schema, grounding, and repetition checks passed'
        : `${validationReport.issues.length} warnings`);

      const result: LookupResult = {
        id: request.id,
        requestId: request.id,
        sessionId: request.sessionId,
        kind: 'contextual',
        normalized,
        classification,
        entries,
        ...(contextBundle.senseSelection ? { senseSelection: contextBundle.senseSelection } : {}),
        contextResult: parsedResult,
        validation: validationReport,
        provider: providerId,
        model,
        usedCache: false,
        createdAt: Date.now(),
        timings: { ...this.store.state().timings },
        prompt: contextBundle.prompt,
        debug: {
          context: contextBundle,
          rawModelOutput: raw,
          issues: validationReport.issues,
        },
      };

      this.store.stageStart('render');
      this.store.stageDone('render', 'Contextual card ready');
      this.store.succeed({ ...result, timings: { ...this.store.state().timings } }, false);
      await this.cache.put(cacheKey, result);
      await this.safeRecord(request, result);
      return result;
    } catch (error) {
      const pipelineError: PipelineError = this.toPipelineError(error);
      this.store.fail(pipelineError);
      if (pipelineError.code !== 'CANCELLED') {
        console.warn('Lookup failed', pipelineError.code, pipelineError.detail ?? '');
      }
      return null;
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }

  private async measure<T>(stage: StageId, fn: () => Promise<T>, signal: AbortSignal): Promise<T> {
    const started = performance.now();
    const value = await fn();
    this.checkAbort(signal);
    this.store.stageDone(stage, undefined, Math.round(performance.now() - started));
    return value;
  }

  private checkAbort(signal: AbortSignal): void {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  }

  private async safeRecord(request: LookupRequest, result: LookupResult): Promise<void> {
    try {
      await this.sessions.record(request, result);
    } catch (error) {
      console.warn('Could not save lookup to local history.', error);
    }
  }

  private toPipelineError(error: unknown): PipelineError {
    if (error instanceof ProviderError) return mapProviderError(error);
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { code: 'CANCELLED', message: 'Lookup cancelled.', recovery: 'retry' };
    }
    return mapProviderError(error);
  }
}

