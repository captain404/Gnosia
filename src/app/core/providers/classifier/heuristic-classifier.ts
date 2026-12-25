import { Classification, ClassificationLabel, NormalizedInput } from '../../models';
import { SAMPLE_IDIOMS } from '../../data/wordnet-seed';
import { cleanDictionaryTerm } from '../../services/normalizer';

const SLANG = new Set([
  'rizz', 'bussin', 'lowkey', 'highkey', 'no cap', 'cap', 'bet', 'salty', 'ghosted', 'flex',
  'lit', 'sus', 'vibe', 'vibes', 'slaps', 'mid', 'drip', 'yeet', 'finna', 'gonna', 'wanna',
  'bougie', 'clout', 'simp', 'stan', 'tea', 'shade', 'fomo', 'yolo', 'goat', 'extra',
]);

const JARGON_TERMS = new Set([
  'api', 'cache', 'deploy', 'middleware', 'ontology', 'phoneme', 'ligand', 'endpoint',
  'kubernetes', 'docker', 'latency', 'throughput', 'refactor', 'webhook', 'idempotent',
  'hermeneutics', 'semiotics', 'p-value', 'confounder', 'arbitrage', 'derivative',
  'triage', 'anaphylaxis', 'myocardial', 'injunction', 'tort', 'fiduciary', 'escrow',
]);

const JARGON_SUFFIXES = ['ism', 'ology', 'itis', 'ectomy', 'genic', 'pathic', 'centric', 'esque'];

const INFORMAL_MARKERS = /(?:^|\s)(?:lol|lmao|omg|btw|imo|tbh|ngl|rn|idk)(?:\s|$)|#\w+|\b\w+(?:ing|ed)\s+(?:af|asf)\b/i;

const KNOWN_IDIOM_WORDS = new Set(Object.keys(SAMPLE_IDIOMS));

export interface HeuristicInput {
  normalized: NormalizedInput;
  dictionaryHit?: boolean;
}

export function classifyHeuristically(input: HeuristicInput): Classification {
  const { normalized } = input;
  const text = normalized.text;
  const lower = text.toLowerCase();
  const tokens = normalized.tokens;
  const clean = cleanDictionaryTerm(text);
  const language = normalized.language;

  if (!text.trim()) {
    return {
      label: 'phrase', confidence: 0, language, provider: 'heuristic',
      rationale: 'No text to classify.',
    };
  }

  if (normalized.sentenceCount >= 2 || tokens.length >= 60) {
    return {
      label: 'paragraph', confidence: 0.92, language, provider: 'heuristic',
      rationale: 'Multiple sentences or a long token count indicate paragraph mode.',
    };
  }

  if (KNOWN_IDIOM_WORDS.has(lower) || /^(?:bite|break|spill|burn|kick|hit|pull|take|under the)\b/.test(lower)) {
    return {
      label: 'idiom', confidence: 0.9, term: lower, language, provider: 'heuristic',
      rationale: 'Matches a known idiom or idiomatic verb pattern.',
    };
  }

  if (tokens.length === 1) {
    const token = clean;
    if (SLANG.has(token)) {
      return {
        label: 'slang', confidence: 0.86, term: token, language, provider: 'heuristic',
        rationale: 'Token appears on the built-in informal/slang list.',
      };
    }
    if (JARGON_TERMS.has(token) || (token.length > 5 && JARGON_SUFFIXES.some((suffix) => token.endsWith(suffix)))) {
      return {
        label: 'jargon', confidence: 0.78, term: token, language, provider: 'heuristic',
        rationale: 'Token matches a technical or domain-specific pattern.',
      };
    }
    if (input.dictionaryHit) {
      return {
        label: 'single_word', confidence: 0.97, term: token, language, provider: 'heuristic',
        rationale: 'Single token with a local dictionary entry.',
      };
    }
    return {
      label: 'single_word', confidence: 0.86, term: token, language, provider: 'heuristic',
      rationale: 'Single token; dictionary availability is not yet known.',
    };
  }

  if (SLANG.has(lower) || INFORMAL_MARKERS.test(text)) {
    return {
      label: 'slang', confidence: 0.72, term: lower, language, provider: 'heuristic',
      rationale: 'Informal markers or a slang expression were detected.',
    };
  }

  const jargonHits = tokens.filter((token) => JARGON_TERMS.has(token.toLowerCase()) || JARGON_SUFFIXES.some((suffix) => token.toLowerCase().endsWith(suffix)));
  if (jargonHits.length > 0) {
    return {
      label: 'jargon', confidence: 0.68, term: lower, language, provider: 'heuristic',
      rationale: `Technical vocabulary detected (${jargonHits.slice(0, 3).join(', ')}).`,
    };
  }

  if (tokens.length <= 6) {
    const hasSentencePunctuation = /[.!?]$/.test(text);
    const confidence = tokens.length <= 3 ? 0.84 : 0.68;
    return {
      label: 'phrase', confidence: hasSentencePunctuation ? 0.6 : confidence, term: lower, language, provider: 'heuristic',
      rationale: `Short multi-word input (${tokens.length} tokens) without a stronger idiom or jargon signal.`,
    };
  }

  if (tokens.length <= 20) {
    return {
      label: 'phrase', confidence: 0.52, term: lower, language, provider: 'heuristic',
      rationale: 'Longer multi-word input; classification is uncertain and may use cloud fallback.',
    };
  }

  return {
    label: 'paragraph', confidence: 0.76, language, provider: 'heuristic',
    rationale: 'A long body of text was provided.',
  };
}

export const HEURISTIC_LABELS: ClassificationLabel[] = ['single_word', 'idiom', 'slang', 'jargon', 'phrase', 'paragraph'];
