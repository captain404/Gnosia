import { describe, expect, it } from 'vitest';
import { ContextualResult } from '../models';
import { GroundingContext, validateContextResult } from './validator';

const validResult: ContextualResult = {
  headword: 'bite the bullet',
  inputType: 'phrase',
  summary: 'A figurative expression about enduring something unpleasant with courage.',
  contextualMeaning: 'In this context the phrase means to accept a difficult necessity and proceed.',
  usageNotes: 'Informal to neutral register; common in speech and journalism.',
  register: 'informal',
  tone: 'resolute',
  examples: [{ text: 'She bit the bullet and made the call.', explanation: 'She accepted an unpleasant necessity.' }],
  notableTerms: [],
  synonyms: ['face the music'],
  antonyms: [],
  etymology: null,
  citations: [{ label: 'WordNet 3.0', url: 'https://wordnet.princeton.edu/', sourceId: 's1' }],
  confidence: 0.8,
};

const grounding: GroundingContext = {
  inputText: 'bite the bullet',
  label: 'phrase',
  dictionaryEntryIds: ['e1'],
  dictionarySenseIds: ['s1'],
  allowedSourceUrls: ['https://wordnet.princeton.edu/'],
  dictionaryDataAvailable: true,
};

describe('context result validation', () => {
  it('accepts a well-formed, grounded result', () => {
    const { result, issues } = validateContextResult(validResult, grounding);
    expect(result).toBeDefined();
    expect(issues.filter((issue) => issue.severity === 'error')).toHaveLength(0);
  });

  it('rejects schema violations', () => {
    const { issues } = validateContextResult({ ...validResult, confidence: 4 }, grounding);
    expect(issues.some((issue) => issue.code === 'SCHEMA' && issue.severity === 'error')).toBe(true);
  });

  it('rejects an invented citation source ID', () => {
    const { issues } = validateContextResult({
      ...validResult,
      citations: [{ label: 'Fake source', url: null, sourceId: 'invented-sense' }],
    }, grounding);
    expect(issues.some((issue) => issue.code === 'CITATION' && issue.severity === 'error')).toBe(true);
  });

  it('requires notable terms to appear in a paragraph', () => {
    const { issues } = validateContextResult({
      ...validResult,
      headword: 'A quiet passage',
      inputType: 'paragraph',
      notableTerms: [{ term: 'nonexistent', meaning: 'not there', note: '' }],
    }, {
      ...grounding,
      label: 'paragraph',
      inputText: 'The room was quiet. The letter remained unopened.',
    });
    expect(issues.some((issue) => issue.code === 'GROUNDING' && issue.severity === 'error')).toBe(true);
  });

  it('detects duplicate sentences', () => {
    const repeated = 'This sentence is repeated in the model output for no good reason at all.';
    const { issues } = validateContextResult({
      ...validResult,
      summary: repeated,
      contextualMeaning: `${repeated} Another distinct sentence follows here.`,
      citations: [],
    }, grounding);
    expect(issues.some((issue) => issue.code === 'REPETITION')).toBe(true);
  });

  it('warns when high confidence has no citations', () => {
    const { issues } = validateContextResult({
      ...validResult,
      citations: [],
      confidence: 0.95,
    }, { ...grounding, dictionaryDataAvailable: false });
    expect(issues.some((issue) => issue.code === 'CONFIDENCE' && issue.severity === 'warning')).toBe(true);
  });

  it('rejects a headword that is not in the input for non-paragraph modes', () => {
    const { issues } = validateContextResult({ ...validResult, headword: 'unrelated' }, grounding);
    expect(issues.some((issue) => issue.code === 'GROUNDING' && issue.severity === 'error')).toBe(true);
  });
});
