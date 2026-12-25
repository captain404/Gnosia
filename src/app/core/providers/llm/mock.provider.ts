import { inject, Injectable } from '@angular/core';
import { SAMPLE_IDIOMS } from '../../data/wordnet-seed';
import { Classification, ContextualResult, DictionaryEntry } from '../../models';
import { tokenizeForOverlap } from '../embeddings/similarity';
import { ClassificationRequest, SensePickRequest, SensePickResult } from '../classifier/classifier.interface';
import { ClassificationProviderAdapter } from '../classifier/provider.interface';
import { classifyHeuristically } from '../classifier/heuristic-classifier';
import { lexicalOverlap } from '../embeddings/similarity';
import { ProviderError } from '../provider-error';
import { TextGenerationProvider, TextGenerationRequest, TextGenerationResult } from './llm.interface';

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) {
    reject(new DOMException('Aborted', 'AbortError'));
    return;
  }
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => {
    clearTimeout(timer);
    reject(new DOMException('Aborted', 'AbortError'));
  }, { once: true });
});

@Injectable({ providedIn: 'root' })
export class MockProvider implements ClassificationProviderAdapter, TextGenerationProvider {
  readonly name = 'mock';

  async classify(request: ClassificationRequest): Promise<Classification> {
    await sleep(180, request.signal);
    return classifyHeuristically({ normalized: request.normalized, dictionaryHit: request.dictionaryHit });
  }

  async pickSense(request: SensePickRequest): Promise<SensePickResult> {
    await sleep(160, request.signal);
    const ranked = request.senses
      .map((sense) => ({ sense, score: lexicalOverlap(request.context, sense.gloss) }))
      .sort((a, b) => b.score - a.score);
    const top = ranked[0];
    return {
      senseId: top?.sense.senseId ?? null,
      confidence: top ? Math.min(0.8, 0.45 + top.score) : 0,
      rationale: 'Mock provider selected the most lexically overlapping sense.',
    };
  }

  async generate(request: TextGenerationRequest): Promise<TextGenerationResult> {
    await sleep(520, request.signal);
    const context = request.context;
    const label = context.classification.label;
    const text = context.normalized.text;

    if (request.repair && request.repair.issues.includes('mock')) {
      throw new ProviderError('INVALID_OUTPUT', 'Mock repair intentionally skipped.', { provider: 'mock' });
    }

    const idiomMeaning = SAMPLE_IDIOMS[text.toLowerCase()];
    const dictionary = context.dictionaryEntries[0];
    const selectedSense = context.senseSelection?.chosenSenseId
      ? context.dictionaryEntries.flatMap((entry) => entry.senses).find((sense) => sense.id === context.senseSelection?.chosenSenseId)
      : undefined;

    const summary = label === 'paragraph'
      ? 'A short passage whose meaning depends on its imagery, tone, and the relationships between its clauses.'
      : idiomMeaning
        ? `An idiomatic expression meaning: ${idiomMeaning}`
        : `A contextual reading of “${text}” as ${label.replace('_', ' ')} usage.`;

    const contextualMeaning = label === 'paragraph'
      ? `The passage builds a quiet, reflective atmosphere. Rather than stating its feeling directly, it relies on charged objects and restrained gestures — the letter, the silence, the spring light — to suggest emotional hesitation. In context, “charged” carries an emotional rather than electrical sense, while “spring” refers to the season and its quality of light.`
      : idiomMeaning
        ? `${text} is used figuratively. ${idiomMeaning} In conversation it often signals resignation, determination, or the decision to proceed despite discomfort.`
        : dictionary && selectedSense
          ? `In this context, “${text}” is closest to the ${dictionary.partOfSpeech} sense: ${selectedSense.gloss} The surrounding session context supports this reading rather than the more literal alternatives.`
          : `“${text}” is best read as ${label.replace('_', ' ')} in this context. The expression depends on its surrounding situation for its precise force, so the explanation below treats it as context-bound rather than as a fixed dictionary definition.`;

    const notableTerms: ContextualResult['notableTerms'] = label === 'paragraph'
      ? this.extractNotableTerms(text)
      : [];

    const result: ContextualResult = {
      headword: label === 'paragraph'
        ? 'Passage interpretation'
        : text.length > 120 ? text.slice(0, 117) + '...' : text,
      inputType: label,
      summary,
      contextualMeaning,
      usageNotes: label === 'idiom'
        ? 'Informal to neutral register. Common in speech, journalism, and narrative dialogue.'
        : label === 'paragraph'
          ? 'Literary register. The effect depends on pacing and the reader’s attention to connotation.'
          : 'Register depends on context. This is a mock-mode explanation generated locally with no network request.',
      register: label === 'paragraph' ? 'literary' : label === 'slang' ? 'informal' : 'neutral',
      tone: label === 'paragraph' ? 'reflective' : 'informative',
      examples: [
        {
          text: label === 'paragraph'
            ? 'The room was charged with a quiet electricity.'
            : `“${text}” appeared in the sentence the user provided.`,
          explanation: label === 'paragraph'
            ? '“Charged” works figuratively here: the room feels emotionally loaded rather than electrically powered.'
            : 'The expression should be read against the surrounding situation, not in isolation.',
        },
        {
          text: label === 'idiom'
            ? 'She decided to bite the bullet and make the call.'
            : 'The context narrows which sense of the expression is relevant.',
          explanation: 'The example shows the expression doing its normal work in a sentence.',
        },
      ],
      notableTerms,
      synonyms: idiomMeaning ? ['face the music', 'grit one’s teeth'] : dictionary?.senses[0]?.synonyms.slice(0, 4) ?? ['expression', 'locution'],
      antonyms: dictionary?.senses[0]?.antonyms.slice(0, 3) ?? [],
      etymology: null,
      citations: dictionary
        ? [{
            label: dictionary.attribution,
            url: dictionary.sourceUrl ?? null,
            sourceId: dictionary.senses[0]?.id ?? dictionary.id,
          }]
        : [{ label: 'Prototype mock explanation (not a dictionary source)', url: null, sourceId: null }],
      confidence: 0.78,
    };

    return {
      raw: JSON.stringify(result),
      model: 'mock-deterministic-v1',
      provider: 'mock',
      attempts: [{ model: 'mock-deterministic-v1', durationMs: 520 }],
      durationMs: 520,
    };
  }

  private extractNotableTerms(text: string): ContextualResult['notableTerms'] {
    const candidates = [...new Set(tokenizeForOverlap(text))]
      .filter((token) => token.length >= 5)
      .slice(0, 4);
    return candidates.map((term) => ({
      term,
      meaning: `A notable word in this passage; in context it contributes to the scene’s mood and meaning.`,
      note: 'Click to start a focused lookup.',
    }));
  }
}

export function mockEntriesWithSelected(entries: DictionaryEntry[]): DictionaryEntry[] {
  return entries;
}
