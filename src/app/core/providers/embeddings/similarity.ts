export function cosineSimilarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'of', 'to', 'in', 'on', 'at', 'for',
  'with', 'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its',
  'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'we', 'they', 'them', 'his', 'her',
  'their', 'our', 'my', 'your', 'not', 'no', 'do', 'does', 'did', 'has', 'have', 'had', 'can',
  'could', 'would', 'should', 'will', 'may', 'might', 'something', 'someone', 'thing', 'things',
]);

export function tokenizeForOverlap(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

export function lexicalOverlap(context: string, gloss: string, examples: string[] = []): number {
  const contextTokens = new Set(tokenizeForOverlap(context));
  if (contextTokens.size === 0) return 0;
  const glossTokens = new Set(tokenizeForOverlap([gloss, ...examples].join(' ')));
  if (glossTokens.size === 0) return 0;
  let intersection = 0;
  for (const token of contextTokens) {
    if (glossTokens.has(token)) intersection += 1;
  }
  return intersection / Math.sqrt(contextTokens.size * glossTokens.size);
}
