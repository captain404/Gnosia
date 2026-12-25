import { environment } from '../../../environments/environment';

export const APP_CONFIG = {
  appName: environment.appName,
  promptVersion: environment.promptVersion,
  cacheTtlMs: 3 * 24 * 60 * 60 * 1000,
  retentionMs: 3 * 24 * 60 * 60 * 1000,
  evidenceTtlMs: 3 * 24 * 60 * 60 * 1000,
  maxInputChars: 12000,
  paragraphMinSentences: 2,
  thresholds: {
    heuristicCertain: 0.82,
    heuristicLow: 0.6,
    idiomConfidence: 0.7,
    paragraphConfidence: 0.8,
    embeddingClearScore: 0.35,
    embeddingClearMargin: 0.06,
    lexicalClearScore: 0.25,
    lexicalClearMargin: 0.08,
    retrievalRelevance: 0.3,
  },
  tokenBudget: {
    input: 6000,
    output: 1200,
    recentTurns: 6,
    retrievedLookups: 5,
  },
  embedding: {
    model: 'Xenova/all-MiniLM-L6-v2',
    dimensions: 384,
  },
  ocr: {
    languages: 'eng',
  },
  stt: {
    whisperModel: 'Xenova/whisper-tiny.en',
  },
  samplePrompts: [
    { label: 'bank', text: 'bank', hint: 'Multiple senses' },
    { label: 'bite the bullet', text: 'bite the bullet', hint: 'Idiom' },
    {
      label: 'Paragraph',
      text: 'The room was charged with a quiet electricity. She set the letter down, unwilling to break the silence, and looked toward the spring light at the window.',
      hint: 'Contextual reading',
    },
    { label: 'jargon', text: 'The deploy failed because the staging cache was invalidated.', hint: 'Technical jargon' },
  ],
} as const;

export type AppConfig = typeof APP_CONFIG;
