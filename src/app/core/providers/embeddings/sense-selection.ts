import { SenseScore, SenseSelection } from '../../models';

export interface SelectionThresholds {
  clearScore: number;
  clearMargin: number;
}

export interface CandidateSense {
  senseId: string;
  entryId: string;
  gloss: string;
  examples: string[];
  frequencyRank: number;
}

export function chooseFromScores(
  scores: SenseScore[],
  method: 'embedding' | 'lexical',
  thresholds: SelectionThresholds,
): SenseSelection {
  if (scores.length === 0) {
    return { scores: [], margin: 0, method: 'none', confidence: 0, ambiguous: true, rationale: 'No senses available.' };
  }
  const sorted = [...scores].sort((a, b) => b.score - a.score);
  const top = sorted[0];
  const second = sorted[1];
  const margin = top ? top.score - (second?.score ?? 0) : 0;
  const clear = !!top && top.score >= thresholds.clearScore && margin >= thresholds.clearMargin;
  return {
    ...(top && clear ? { chosenSenseId: top.senseId } : {}),
    scores: sorted,
    margin,
    method: clear ? method : 'none',
    confidence: clear && top ? Math.min(0.98, 0.55 + top.score * 0.5 + margin) : Math.max(0.15, (top?.score ?? 0) * 0.8),
    ambiguous: !clear,
    rationale: clear
      ? `Top ${method} score ${top?.score.toFixed(2)} with margin ${margin.toFixed(2)}.`
      : `No clear winner: top score ${top?.score.toFixed(2)}, margin ${margin.toFixed(2)}.`,
  };
}

export function singleSenseSelection(candidate: CandidateSense): SenseSelection {
  return {
    chosenSenseId: candidate.senseId,
    chosenEntryId: candidate.entryId,
    scores: [{ senseId: candidate.senseId, score: 1, method: 'prior' }],
    margin: 1,
    method: 'single',
    confidence: 1,
    ambiguous: false,
    rationale: 'The entry has a single sense.',
  };
}

export function priorSelection(candidates: CandidateSense[], reason = 'Frequency prior used because context is unavailable.'): SenseSelection {
  if (candidates.length === 0) {
    return { scores: [], margin: 0, method: 'none', confidence: 0, ambiguous: true, rationale: 'No senses available.' };
  }
  const sorted = [...candidates].sort((a, b) => a.frequencyRank - b.frequencyRank);
  const top = sorted[0];
  return {
    chosenSenseId: top?.senseId,
    chosenEntryId: top?.entryId,
    scores: sorted.map((candidate, index) => ({
      senseId: candidate.senseId,
      score: Math.max(0.1, 1 - index * 0.18),
      method: 'prior' as const,
    })),
    margin: sorted.length > 1 ? (sorted[1] ? 0.18 : 1) : 1,
    method: 'prior',
    confidence: sorted.length === 1 ? 1 : 0.42,
    ambiguous: sorted.length > 1,
    rationale: reason,
  };
}

export function classifierSelection(
  senseId: string | null,
  confidence: number,
  candidates: CandidateSense[],
  scores: SenseScore[],
  rationale?: string,
): SenseSelection {
  if (!senseId || !candidates.some((candidate) => candidate.senseId === senseId)) {
    return priorSelection(candidates, 'Classifier sense pick was invalid; frequency prior used.');
  }
  const candidate = candidates.find((item) => item.senseId === senseId);
  return {
    chosenSenseId: senseId,
    chosenEntryId: candidate?.entryId,
    scores,
    margin: 0,
    method: 'classifier',
    confidence: Math.max(0.1, Math.min(1, confidence)),
    ambiguous: false,
    rationale: rationale ?? 'The cloud classifier selected a sense.',
  };
}

export function applyUserSenseChoice(selection: SenseSelection, senseId: string, entryId: string): SenseSelection {
  return {
    ...selection,
    chosenSenseId: senseId,
    chosenEntryId: entryId,
    method: 'user',
    confidence: 1,
    ambiguous: false,
    rationale: 'Sense selected by the user.',
  };
}

export function findSelectedSense(
  candidates: CandidateSense[],
  selection: SenseSelection | undefined,
): CandidateSense | undefined {
  if (!selection?.chosenSenseId) return undefined;
  return candidates.find((candidate) => candidate.senseId === selection.chosenSenseId);
}
