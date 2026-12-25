import { NormalizedInput } from '../models';

const REPLACEMENTS: Array<[RegExp, string]> = [
  [/[\u2018\u2019\u201A\u201B\u2032]/g, "'"],
  [/[\u201C\u201D\u201E\u201F\u2033]/g, '"'],
  [/[\u2013\u2014\u2212]/g, '-'],
  [/\u2026/g, '...'],
  [/\u00A0/g, ' '],
  [/\u200B/g, ''],
  [/\uFEFF/g, ''],
];

const WORD_RE = /[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu;
const SENTENCE_END_RE = /[.!?](?:\s|$)/g;

export function normalizeText(raw: string): NormalizedInput {
  const source = raw ?? '';
  let text = source.normalize('NFKC');
  for (const [pattern, replacement] of REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  text = text
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const tokens = text.match(WORD_RE) ?? [];
  const sentenceMatches = text.match(SENTENCE_END_RE) ?? [];
  const sentenceCount = text.length === 0 ? 0 : Math.max(sentenceMatches.length, text.includes('\n\n') ? 2 : 1);

  return {
    raw: source,
    text,
    language: detectLanguage(text),
    source: 'text',
    isSingleToken: tokens.length === 1,
    tokens,
    sentenceCount,
    charCount: text.length,
  };
}

export function detectLanguage(text: string): string {
  if (!text.trim()) return 'und';
  if (!/\p{L}/u.test(text)) return 'und';
  const lower = text.toLowerCase();
  const englishHints = new Set([
    'the', 'and', 'of', 'to', 'a', 'in', 'is', 'that', 'it', 'for', 'was', 'with', 'as', 'on',
    'be', 'at', 'this', 'by', 'from', 'or', 'an', 'but', 'not', 'are', 'have', 'you', 'we',
  ]);
  const words = lower.match(/[a-z']+/g) ?? [];
  if (words.length === 0) return 'und';
  const hits = words.filter((word) => englishHints.has(word)).length;
  const ratio = hits / Math.max(words.length, 1);
  if (words.length === 1) {
    return /^[a-z][a-z'-]*$/.test(words[0]) ? 'en' : 'und';
  }
  return ratio >= 0.12 || /^[a-z][a-z'-]*$/.test(lower) ? 'en' : 'und';
}

export function isParagraph(text: string): boolean {
  const normalized = normalizeText(text);
  return normalized.sentenceCount >= 2 || normalized.tokens.length >= 60;
}

export function cleanDictionaryTerm(term: string): string {
  return term
    .normalize('NFKC')
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function morphologicalVariants(term: string): string[] {
  const base = cleanDictionaryTerm(term);
  const variants = new Set<string>([base]);
  if (base.length > 4) {
    if (base.endsWith('ies')) variants.add(base.slice(0, -3) + 'y');
    if (base.endsWith('es')) variants.add(base.slice(0, -2));
    if (base.endsWith('s')) variants.add(base.slice(0, -1));
    if (base.endsWith('ing')) {
      const stem = base.slice(0, -3);
      variants.add(stem);
      variants.add(stem + 'e');
      if (/([b-df-hj-np-tv-z])\1$/.test(stem)) variants.add(stem.slice(0, -1));
    }
    if (base.endsWith('ed')) {
      const stem = base.slice(0, -2);
      variants.add(stem);
      variants.add(base.slice(0, -1));
      if (/([b-df-hj-np-tv-z])\1$/.test(stem)) variants.add(stem.slice(0, -1));
    }
    if (base.endsWith('er')) {
      const stem = base.slice(0, -2);
      variants.add(stem);
      if (/([b-df-hj-np-tv-z])\1$/.test(stem)) variants.add(stem.slice(0, -1));
    }
    if (base.endsWith('est')) {
      const stem = base.slice(0, -3);
      variants.add(stem);
      if (/([b-df-hj-np-tv-z])\1$/.test(stem)) variants.add(stem.slice(0, -1));
    }
  }
  return [...variants].filter(Boolean);
}
