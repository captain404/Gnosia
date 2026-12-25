import { ContextualResult, ValidationIssue, ValidationReport } from '../models';
import { contextResultSchema } from './schemas';

export interface GroundingContext {
  inputText: string;
  label: string;
  dictionaryEntryIds: string[];
  dictionarySenseIds: string[];
  allowedSourceUrls: string[];
  dictionaryDataAvailable: boolean;
}

export function parseModelJson(raw: string): unknown {
  let text = raw.trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  }
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeSentence(sentence: string): string {
  return sentence.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
}

function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
}

function duplicateSentences(text: string): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/).map(normalizeSentence).filter((sentence) => sentence.length > 25);
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const sentence of sentences) {
    if (seen.has(sentence)) duplicates.add(sentence);
    seen.add(sentence);
  }
  return [...duplicates];
}

function repeatedNgrams(text: string, n = 8): string[] {
  const tokens = words(text);
  const counts = new Map<string, number>();
  for (let index = 0; index + n <= tokens.length; index += 1) {
    const gram = tokens.slice(index, index + n).join(' ');
    counts.set(gram, (counts.get(gram) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, count]) => count > 2).map(([gram]) => gram);
}

function jaccard(a: string, b: string): number {
  const setA = new Set(words(a));
  const setB = new Set(words(b));
  if (setA.size === 0 && setB.size === 0) return 1;
  let intersection = 0;
  for (const token of setA) if (setB.has(token)) intersection += 1;
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function appearsInInput(term: string, input: string): boolean {
  const normalizedTerm = term.toLowerCase().trim();
  if (!normalizedTerm) return false;
  return input.toLowerCase().includes(normalizedTerm);
}

export function validateContextResult(
  raw: unknown,
  grounding: GroundingContext,
): { result?: ContextualResult; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const parsed = contextResultSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      issues.push({
        code: 'SCHEMA',
        severity: 'error',
        message: issue.message,
        path: issue.path.join('.'),
      });
    }
    return { issues };
  }

  const result = parsed.data;
  const sourceIds = new Set([...grounding.dictionaryEntryIds, ...grounding.dictionarySenseIds]);
  const urls = new Set(grounding.allowedSourceUrls.filter(Boolean));

  if (result.inputType !== grounding.label) {
    issues.push({
      code: 'GROUNDING', severity: 'warning',
      message: `Model classified the input as ${result.inputType}, but the pipeline classified it as ${grounding.label}.`,
      path: 'inputType',
    });
  }

  if (grounding.label !== 'paragraph' && !appearsInInput(result.headword, grounding.inputText)) {
    issues.push({
      code: 'GROUNDING', severity: 'error',
      message: 'The result headword does not appear in the input.',
      path: 'headword',
    });
  }

  if (grounding.label === 'paragraph') {
    const inputLower = grounding.inputText.toLowerCase();
    for (const [index, term] of result.notableTerms.entries()) {
      if (!inputLower.includes(term.term.toLowerCase())) {
        issues.push({
          code: 'GROUNDING', severity: 'error',
          message: `Notable term "${term.term}" does not appear in the paragraph.`,
          path: `notableTerms.${index}.term`,
        });
      }
    }
  }

  for (const [index, citation] of result.citations.entries()) {
    if (citation.sourceId && !sourceIds.has(citation.sourceId)) {
      issues.push({
        code: 'CITATION', severity: 'error',
        message: `Citation sourceId "${citation.sourceId}" was not provided by the dictionary.`,
        path: `citations.${index}.sourceId`,
      });
    }
    if (citation.url && !urls.has(citation.url)) {
      issues.push({
        code: 'CITATION', severity: 'error',
        message: 'Citation URL is not an approved provided source URL.',
        path: `citations.${index}.url`,
      });
    }
  }

  if (result.citations.length === 0 && grounding.dictionaryDataAvailable) {
    issues.push({
      code: 'CITATION', severity: 'warning',
      message: 'Dictionary data was available but the result cites no source.',
      path: 'citations',
    });
  }

  const allProse = [result.summary, result.contextualMeaning, result.usageNotes].join(' ');
  for (const duplicate of duplicateSentences(allProse)) {
    issues.push({
      code: 'REPETITION', severity: 'error',
      message: `Duplicate sentence detected: "${duplicate.slice(0, 80)}..."`,
    });
  }
  for (const gram of repeatedNgrams(allProse)) {
    issues.push({
      code: 'REPETITION', severity: 'warning',
      message: `Repeated phrase detected: "${gram}".`,
    });
  }
  if (jaccard(result.summary, result.contextualMeaning) > 0.7) {
    issues.push({
      code: 'REPETITION', severity: 'error',
      message: 'Summary and contextual meaning are too similar.',
      path: 'contextualMeaning',
    });
  }

  const notableMax = grounding.label === 'paragraph' ? 8 : 3;
  if (result.notableTerms.length > notableMax) {
    issues.push({
      code: 'LENGTH', severity: 'error',
      message: `Too many notable terms for ${grounding.label}. Maximum is ${notableMax}.`,
      path: 'notableTerms',
    });
  }
  if (result.examples.length < 1 || result.examples.length > 5) {
    issues.push({
      code: 'LENGTH', severity: 'error',
      message: 'Between 1 and 5 examples are required.',
      path: 'examples',
    });
  }
  if (result.confidence > 0.85 && result.citations.length === 0) {
    issues.push({
      code: 'CONFIDENCE', severity: 'warning',
      message: 'High confidence is claimed without any citations.',
      path: 'confidence',
    });
  }
  if (result.etymology && !result.citations.some((citation) => citation.url || citation.sourceId)) {
    issues.push({
      code: 'GROUNDING', severity: 'warning',
      message: 'Etymology is asserted without a source citation.',
      path: 'etymology',
    });
  }

  return { result, issues };
}

export function buildValidationReport(
  issues: ValidationIssue[],
  meta: { provider: string; model: string; attempt: number; durationMs: number },
): ValidationReport {
  return {
    ok: !issues.some((issue) => issue.severity === 'error'),
    issues,
    provider: meta.provider,
    model: meta.model,
    attempt: meta.attempt,
    durationMs: meta.durationMs,
  };
}

export function formatIssuesForRepair(issues: ValidationIssue[]): string {
  return issues
    .map((issue, index) => `${index + 1}. [${issue.code}] ${issue.path ? issue.path + ': ' : ''}${issue.message}`)
    .join('\n');
}
