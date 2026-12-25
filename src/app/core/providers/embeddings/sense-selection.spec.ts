import { describe, expect, it } from 'vitest';
import {
  CandidateSense, chooseFromScores, classifierSelection, priorSelection, singleSenseSelection,
} from './sense-selection';

const candidates: CandidateSense[] = [
  { senseId: 's1', entryId: 'e1', gloss: 'a financial institution', examples: [], frequencyRank: 1 },
  { senseId: 's2', entryId: 'e1', gloss: 'the land alongside a river', examples: [], frequencyRank: 2 },
  { senseId: 's3', entryId: 'e1', gloss: 'to tilt sideways', examples: [], frequencyRank: 3 },
];

const thresholds = { clearScore: 0.35, clearMargin: 0.06 };

describe('sense selection thresholds', () => {
  it('selects a single sense directly', () => {
    const result = singleSenseSelection(candidates[0]!);
    expect(result.method).toBe('single');
    expect(result.chosenSenseId).toBe('s1');
    expect(result.ambiguous).toBe(false);
  });

  it('selects a clear embedding winner', () => {
    const result = chooseFromScores([
      { senseId: 's1', score: 0.61, method: 'embedding' },
      { senseId: 's2', score: 0.38, method: 'embedding' },
      { senseId: 's3', score: 0.2, method: 'embedding' },
    ], 'embedding', thresholds);
    expect(result.chosenSenseId).toBe('s1');
    expect(result.ambiguous).toBe(false);
    expect(result.margin).toBeCloseTo(0.23);
  });

  it('reports ambiguity when the margin is too small', () => {
    const result = chooseFromScores([
      { senseId: 's1', score: 0.41, method: 'embedding' },
      { senseId: 's2', score: 0.39, method: 'embedding' },
    ], 'embedding', thresholds);
    expect(result.chosenSenseId).toBeUndefined();
    expect(result.ambiguous).toBe(true);
    expect(result.method).toBe('none');
  });

  it('reports ambiguity when the top score is below threshold', () => {
    const result = chooseFromScores([
      { senseId: 's1', score: 0.2, method: 'lexical' },
      { senseId: 's2', score: 0.1, method: 'lexical' },
    ], 'lexical', { clearScore: 0.25, clearMargin: 0.08 });
    expect(result.ambiguous).toBe(true);
  });

  it('uses frequency prior when context is unavailable', () => {
    const result = priorSelection(candidates, 'no context');
    expect(result.method).toBe('prior');
    expect(result.chosenSenseId).toBe('s1');
    expect(result.ambiguous).toBe(true);
  });

  it('accepts a valid classifier pick and rejects an invented sense ID', () => {
    const valid = classifierSelection('s2', 0.8, candidates, []);
    expect(valid.chosenSenseId).toBe('s2');
    expect(valid.method).toBe('classifier');
    const invalid = classifierSelection('invented', 0.9, candidates, []);
    expect(invalid.chosenSenseId).toBe('s1');
    expect(invalid.method).toBe('prior');
  });
});
