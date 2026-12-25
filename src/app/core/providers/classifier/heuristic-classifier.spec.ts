import { describe, expect, it } from 'vitest';
import { classifyHeuristically } from './heuristic-classifier';
import { normalizeText } from '../../services/normalizer';

function classify(text: string, dictionaryHit = false) {
  return classifyHeuristically({ normalized: normalizeText(text), dictionaryHit });
}

describe('heuristic classifier', () => {
  it('classifies a dictionary-backed single token as single_word with high confidence', () => {
    const result = classify('bank', true);
    expect(result.label).toBe('single_word');
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
    expect(result.provider).toBe('heuristic');
  });

  it('classifies a known idiom', () => {
    expect(classify('bite the bullet').label).toBe('idiom');
  });

  it('classifies a multi-sentence input as paragraph', () => {
    const result = classify('The light was fading. She closed the book and waited.');
    expect(result.label).toBe('paragraph');
    expect(result.confidence).toBeGreaterThanOrEqual(0.8);
  });

  it('classifies slang', () => {
    expect(classify('rizz').label).toBe('slang');
  });

  it('classifies technical jargon', () => {
    expect(classify('kubernetes').label).toBe('jargon');
  });

  it('marks a longer ambiguous multi-word input with low confidence', () => {
    const result = classify('the strange development near the old harbour gates today');
    expect(['phrase', 'paragraph']).toContain(result.label);
    expect(result.confidence).toBeLessThan(0.7);
  });

  it('returns zero confidence for empty input', () => {
    expect(classify('   ').confidence).toBe(0);
  });
});
