import { describe, expect, it } from 'vitest';
import { normalizeText, detectLanguage, cleanDictionaryTerm, morphologicalVariants } from './normalizer';

describe('normalizeText', () => {
  it('normalizes smart quotes, dashes, ellipses, and whitespace', () => {
    const result = normalizeText('  “Hello”—she said…\n\n\n  “again”  ');
    expect(result.text).toBe('"Hello"-she said...\n\n"again"');
  });

  it('detects a single token', () => {
    expect(normalizeText(' bank ').isSingleToken).toBe(true);
    expect(normalizeText('bank account').isSingleToken).toBe(false);
  });

  it('counts sentences and preserves a paragraph', () => {
    const result = normalizeText('First sentence. Second sentence! Third?');
    expect(result.sentenceCount).toBe(3);
    expect(result.tokens).toEqual(['First', 'sentence', 'Second', 'sentence', 'Third']);
  });

  it('keeps raw text for display', () => {
    const raw = '  “Hello”  ';
    expect(normalizeText(raw).raw).toBe(raw);
    expect(normalizeText(raw).text).toBe('"Hello"');
  });

  it('falls back to und for non-linguistic text', () => {
    expect(detectLanguage('1234 !!!')).toBe('und');
    expect(detectLanguage('')).toBe('und');
  });

  it('detects English for a single word and a sentence', () => {
    expect(detectLanguage('bank')).toBe('en');
    expect(detectLanguage('This is a sentence about the sea.')).toBe('en');
  });
});

describe('dictionary term helpers', () => {
  it('strips surrounding punctuation and lowercases', () => {
    expect(cleanDictionaryTerm('  “Bank,” ')).toBe('bank');
  });

  it('generates reasonable morphological variants', () => {
    expect(morphologicalVariants('running')).toContain('run');
    expect(morphologicalVariants('stories')).toContain('story');
  });
});
