import { Injectable, inject } from '@angular/core';
import { APP_CONFIG } from '../config/app-config';
import { DictionaryEntry, NormalizedInput, SenseSelection, SessionTurn } from '../models';
import { SettingsService } from './settings.service';
import { TransformersEmbeddingProvider } from '../providers/embeddings/transformers-embedding.provider';
import { cosineSimilarity, lexicalOverlap } from '../providers/embeddings/similarity';
import {
  CandidateSense, applyUserSenseChoice, chooseFromScores, classifierSelection,
  findSelectedSense, priorSelection, singleSenseSelection,
} from '../providers/embeddings/sense-selection';
import { OpenRouterProvider } from '../providers/llm/openrouter.provider';
import { ProviderError } from '../providers/provider-error';

export interface SenseSelectionContext {
  entries: DictionaryEntry[];
  normalized: NormalizedInput;
  recentTurns: SessionTurn[];
  signal?: AbortSignal;
  allowCloud: boolean;
}

@Injectable({ providedIn: 'root' })
export class SenseSelectorService {
  private readonly embeddings = inject(TransformersEmbeddingProvider);
  private readonly settings = inject(SettingsService);
  private readonly openrouter = inject(OpenRouterProvider);

  readonly embeddingStatus = this.embeddings.status;

  toCandidates(entries: DictionaryEntry[]): CandidateSense[] {
    return entries.flatMap((entry) => entry.senses.map((sense) => ({
      senseId: sense.id,
      entryId: entry.id,
      gloss: sense.gloss,
      examples: sense.examples,
      frequencyRank: sense.frequencyRank ?? 999,
    })));
  }

  async select(context: SenseSelectionContext): Promise<SenseSelection> {
    const candidates = this.toCandidates(context.entries);
    if (candidates.length === 0) {
      return { scores: [], margin: 0, method: 'none', confidence: 0, ambiguous: true, rationale: 'No dictionary senses found.' };
    }
    if (candidates.length === 1) {
      return singleSenseSelection(candidates[0]!);
    }

    const sessionText = context.recentTurns
      .filter((turn) => turn.role === 'user')
      .slice(-3)
      .map((turn) => turn.text)
      .join(' ');
    const hasContext = sessionText.trim().length > 0;
    const contextText = [context.normalized.text, sessionText].filter(Boolean).join(' ');

    if (!hasContext) {
      return priorSelection(candidates, 'No surrounding context; the most frequent sense is shown and all senses remain available.');
    }

    let scores = candidates.map((candidate) => ({
      senseId: candidate.senseId,
      score: 0,
      method: 'embedding' as const,
    }));

    if (this.settings.settings().embeddingsEnabled) {
      try {
        const glossTexts = candidates.map((candidate) => `${candidate.gloss} ${candidate.examples.join(' ')}`.trim());
        const vectors = await this.embeddings.embed([contextText, ...glossTexts], context.signal);
        const contextVector = vectors[0];
        if (contextVector) {
          scores = candidates.map((candidate, index) => ({
            senseId: candidate.senseId,
            score: cosineSimilarity(contextVector, vectors[index + 1]!),
            method: 'embedding' as const,
          }));
          const embeddingSelection = chooseFromScores(scores, 'embedding', {
            clearScore: APP_CONFIG.thresholds.embeddingClearScore,
            clearMargin: APP_CONFIG.thresholds.embeddingClearMargin,
          });
          if (!embeddingSelection.ambiguous) {
            return {
              ...embeddingSelection,
              chosenEntryId: findSelectedSense(candidates, embeddingSelection)?.entryId,
            };
          }
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') throw error;
        scores = [];
      }
    }

    const lexicalScores = candidates.map((candidate) => ({
      senseId: candidate.senseId,
      score: lexicalOverlap(contextText, candidate.gloss, candidate.examples),
      method: 'lexical' as const,
    }));
    const lexicalSelection = chooseFromScores(lexicalScores, 'lexical', {
      clearScore: APP_CONFIG.thresholds.lexicalClearScore,
      clearMargin: APP_CONFIG.thresholds.lexicalClearMargin,
    });
    if (!lexicalSelection.ambiguous) {
      return {
        ...lexicalSelection,
        chosenEntryId: findSelectedSense(candidates, lexicalSelection)?.entryId,
      };
    }

    if (context.allowCloud && this.settings.isCloudMode()) {
      try {
        const picked = await this.openrouter.pickSense({
          term: context.normalized.text,
          context: contextText,
          senses: candidates.map((candidate) => ({
            senseId: candidate.senseId,
            entryId: candidate.entryId,
            partOfSpeech: context.entries.find((entry) => entry.id === candidate.entryId)?.partOfSpeech ?? 'unknown',
            gloss: candidate.gloss,
          })),
          ...(context.signal ? { signal: context.signal } : {}),
        });
        const selection = classifierSelection(
          picked.senseId,
          picked.confidence,
          candidates,
          lexicalScores,
          picked.rationale,
        );
        return selection;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') throw error;
        if (!(error instanceof ProviderError)) {
          // Fall through to the prior below.
        }
      }
    }

    return {
      ...priorSelection(candidates, 'Senses remain ambiguous; the first sense is shown as a starting point.'),
      ambiguous: true,
      scores: lexicalScores,
    };
  }

  chooseManually(selection: SenseSelection, senseId: string, entryId: string): SenseSelection {
    return applyUserSenseChoice(selection, senseId, entryId);
  }

  findSelected(entries: DictionaryEntry[], selection: SenseSelection | undefined) {
    return findSelectedSense(this.toCandidates(entries), selection);
  }
}
