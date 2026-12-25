import { Injectable, inject } from '@angular/core';
import { Classification, NormalizedInput } from '../models';
import { SettingsService } from '../services/settings.service';
import { classifyHeuristically } from '../providers/classifier/heuristic-classifier';
import { OpenRouterProvider } from '../providers/llm/openrouter.provider';
import { ProviderError } from '../providers/provider-error';

@Injectable({ providedIn: 'root' })
export class ClassifierService {
  private readonly settings = inject(SettingsService);
  private readonly openrouter = inject(OpenRouterProvider);

  async classify(
    normalized: NormalizedInput,
    dictionaryHit: boolean,
    signal?: AbortSignal,
    forceCloud = false,
  ): Promise<Classification> {
    const heuristic = classifyHeuristically({ normalized, dictionaryHit });
    const needsCloud = forceCloud || heuristic.confidence < 0.6 || (heuristic.label === 'phrase' && heuristic.confidence < 0.7);
    if (!needsCloud || !this.settings.isCloudMode() || !this.settings.consentGiven()) return heuristic;

    try {
      const cloud = await this.openrouter.classify({
        normalized,
        dictionaryHit,
        ...(signal ? { signal } : {}),
      });
      return {
        ...cloud,
        term: cloud.term ?? heuristic.term,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      if (error instanceof ProviderError) {
        // Keep the deterministic classification when the cloud classifier fails.
        return { ...heuristic, rationale: `${heuristic.rationale ?? ''} Cloud classifier unavailable: ${error.code}.`.trim() };
      }
      return heuristic;
    }
  }
}
