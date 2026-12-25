import { z } from 'zod';

export const classificationLabelSchema = z.enum([
  'single_word', 'idiom', 'slang', 'jargon', 'phrase', 'paragraph',
]);

export const classificationResultSchema = z.object({
  label: classificationLabelSchema,
  confidence: z.number().min(0).max(1),
  rationale: z.string().max(500).optional(),
});

export const sensePickResultSchema = z.object({
  senseId: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  rationale: z.string().max(500).optional(),
});

export const citationSchema = z.object({
  label: z.string().min(1).max(200),
  url: z.string().url().nullable(),
  sourceId: z.string().nullable(),
});

export const contextResultSchema = z.object({
  headword: z.string().min(1).max(120),
  inputType: classificationLabelSchema,
  summary: z.string().min(8).max(600),
  contextualMeaning: z.string().min(8).max(2000),
  usageNotes: z.string().max(800),
  register: z.string().max(120).nullable(),
  tone: z.string().max(120).nullable(),
  examples: z.array(z.object({
    text: z.string().min(1).max(400),
    explanation: z.string().max(400),
  })).min(1).max(5),
  notableTerms: z.array(z.object({
    term: z.string().min(1).max(80),
    meaning: z.string().min(1).max(400),
    note: z.string().max(300),
  })).max(8),
  synonyms: z.array(z.string().max(80)).max(12),
  antonyms: z.array(z.string().max(80)).max(12),
  etymology: z.string().max(1000).nullable(),
  citations: z.array(citationSchema).max(8),
  confidence: z.number().min(0).max(1),
});

export const contextResultJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: [
    'headword', 'inputType', 'summary', 'contextualMeaning', 'usageNotes', 'register', 'tone',
    'examples', 'notableTerms', 'synonyms', 'antonyms', 'etymology', 'citations', 'confidence',
  ],
  properties: {
    headword: { type: 'string' },
    inputType: { type: 'string', enum: ['single_word', 'idiom', 'slang', 'jargon', 'phrase', 'paragraph'] },
    summary: { type: 'string' },
    contextualMeaning: { type: 'string' },
    usageNotes: { type: 'string' },
    register: { type: ['string', 'null'] },
    tone: { type: ['string', 'null'] },
    examples: {
      type: 'array', minItems: 1, maxItems: 5,
      items: {
        type: 'object', additionalProperties: false, required: ['text', 'explanation'],
        properties: { text: { type: 'string' }, explanation: { type: 'string' } },
      },
    },
    notableTerms: {
      type: 'array', maxItems: 8,
      items: {
        type: 'object', additionalProperties: false, required: ['term', 'meaning', 'note'],
        properties: { term: { type: 'string' }, meaning: { type: 'string' }, note: { type: 'string' } },
      },
    },
    synonyms: { type: 'array', maxItems: 12, items: { type: 'string' } },
    antonyms: { type: 'array', maxItems: 12, items: { type: 'string' } },
    etymology: { type: ['string', 'null'] },
    citations: {
      type: 'array', maxItems: 8,
      items: {
        type: 'object', additionalProperties: false, required: ['label', 'url', 'sourceId'],
        properties: { label: { type: 'string' }, url: { type: ['string', 'null'] }, sourceId: { type: ['string', 'null'] } },
      },
    },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
  },
};

export const classificationJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['label', 'confidence'],
  properties: {
    label: { type: 'string', enum: ['single_word', 'idiom', 'slang', 'jargon', 'phrase', 'paragraph'] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    rationale: { type: 'string' },
  },
};

export const sensePickJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['senseId', 'confidence'],
  properties: {
    senseId: { type: ['string', 'null'] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    rationale: { type: 'string' },
  },
};
