export type InputKind = 'text' | 'image' | 'audio';
export type ClassificationLabel = 'single_word' | 'idiom' | 'slang' | 'jargon' | 'phrase' | 'paragraph';
export type DictionarySource = 'wordnet' | 'wiktionary' | 'custom';
export type DictionarySourceSetting = 'auto' | 'wordnet' | 'wiktionary' | 'both';

export const CLASSIFICATION_LABELS: ClassificationLabel[] = [
  'single_word',
  'idiom',
  'slang',
  'jargon',
  'phrase',
  'paragraph',
];

export interface LookupRequest {
  id: string;
  kind: InputKind;
  text: string;
  sessionId: string;
  createdAt: number;
  options: {
    targetLanguage: 'en';
    forceCloud?: boolean;
    regenerate?: boolean;
  };
}

export interface NormalizedInput {
  raw: string;
  text: string;
  language: string;
  source: InputKind | 'ocr' | 'stt';
  isSingleToken: boolean;
  tokens: string[];
  sentenceCount: number;
  charCount: number;
  sourceConfidence?: number;
}

export interface Classification {
  label: ClassificationLabel;
  confidence: number;
  term?: string;
  language: string;
  rationale?: string;
  provider: 'heuristic' | 'local' | 'openrouter';
}

export interface DictionarySense {
  id: string;
  gloss: string;
  examples: string[];
  synonyms: string[];
  antonyms: string[];
  register?: string;
  domain?: string;
  frequencyRank?: number;
}

export interface DictionaryEntry {
  id: string;
  lemma: string;
  normalizedLemma: string;
  partOfSpeech: string;
  pronunciation?: string;
  senses: DictionarySense[];
  source: DictionarySource;
  license: string;
  attribution: string;
  sourceUrl?: string;
}

export interface SenseScore {
  senseId: string;
  score: number;
  method: 'embedding' | 'lexical' | 'prior' | 'classifier';
}

export interface SenseSelection {
  chosenSenseId?: string;
  chosenEntryId?: string;
  scores: SenseScore[];
  margin: number;
  method: 'single' | 'embedding' | 'lexical' | 'prior' | 'classifier' | 'user' | 'none';
  confidence: number;
  ambiguous: boolean;
  rationale: string;
}

export interface SessionTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
}

export interface RetrievedLookup {
  lookupId: string;
  text: string;
  summary: string;
  score: number;
  createdAt: number;
}

export interface ContextBundle {
  query: string;
  normalized: NormalizedInput;
  classification: Classification;
  dictionaryEntries: DictionaryEntry[];
  senseSelection?: SenseSelection;
  recentTurns: SessionTurn[];
  retrievedLookups: RetrievedLookup[];
  tokenEstimate: number;
  prompt: {
    system: string;
    user: string;
  };
}

export interface ContextExample {
  text: string;
  explanation: string;
}

export interface NotableTerm {
  term: string;
  meaning: string;
  note: string;
}

export interface Citation {
  label: string;
  url: string | null;
  sourceId: string | null;
}

export interface ContextualResult {
  headword: string;
  inputType: ClassificationLabel;
  summary: string;
  contextualMeaning: string;
  usageNotes: string;
  register: string | null;
  tone: string | null;
  examples: ContextExample[];
  notableTerms: NotableTerm[];
  synonyms: string[];
  antonyms: string[];
  etymology: string | null;
  citations: Citation[];
  confidence: number;
}

export type ValidationIssueCode = 'SCHEMA' | 'GROUNDING' | 'REPETITION' | 'LENGTH' | 'CONFIDENCE' | 'CITATION';

export interface ValidationIssue {
  code: ValidationIssueCode;
  message: string;
  severity: 'error' | 'warning';
  path?: string;
}

export interface ValidationReport {
  ok: boolean;
  issues: ValidationIssue[];
  provider: string;
  model: string;
  attempt: number;
  durationMs: number;
}

export interface DictionaryFallbackData {
  entries: DictionaryEntry[];
  selection?: SenseSelection;
}

export interface LookupResult {
  id: string;
  requestId: string;
  sessionId: string;
  kind: 'dictionary' | 'contextual';
  normalized: NormalizedInput;
  classification: Classification;
  entries: DictionaryEntry[];
  senseSelection?: SenseSelection;
  contextResult?: ContextualResult;
  validation?: ValidationReport;
  provider: string;
  model?: string;
  usedCache: boolean;
  createdAt: number;
  timings: Partial<Record<StageId, number>>;
  prompt?: ContextBundle['prompt'];
  debug?: {
    context?: ContextBundle;
    rawModelOutput?: string;
    issues?: ValidationIssue[];
  };
}

export type StageId =
  | 'normalize'
  | 'classify'
  | 'dictionary'
  | 'sense'
  | 'context'
  | 'generate'
  | 'validate'
  | 'render';

export interface StageState {
  id: StageId;
  label: string;
  status: 'pending' | 'active' | 'done' | 'failed' | 'skipped';
  detail?: string;
}

export type PipelineStatus = 'idle' | 'running' | 'success' | 'error' | 'cancelled';

export type PipelineErrorCode =
  | 'PERMISSION_DENIED'
  | 'OCR_FAILED'
  | 'STT_FAILED'
  | 'EMPTY_INPUT'
  | 'DICTIONARY_MISS'
  | 'EMBEDDING_UNAVAILABLE'
  | 'MODEL_LOAD_FAILED'
  | 'AUTH'
  | 'RATE_LIMIT'
  | 'TIMEOUT'
  | 'NETWORK'
  | 'INVALID_OUTPUT'
  | 'PROVIDER_EXHAUSTED'
  | 'CONSENT_REQUIRED'
  | 'CANCELLED'
  | 'STORAGE_FULL'
  | 'UNKNOWN';

export type RecoveryAction = 'retry' | 'edit' | 'settings' | 'local' | 'choose_sense' | 'consent';

export interface PipelineError {
  code: PipelineErrorCode;
  message: string;
  recovery: RecoveryAction;
  detail?: string;
}

export interface PipelineState {
  status: PipelineStatus;
  currentStage: StageId;
  stages: StageState[];
  request?: LookupRequest;
  normalized?: NormalizedInput;
  classification?: Classification;
  entries: DictionaryEntry[];
  senseSelection?: SenseSelection;
  result?: LookupResult;
  error?: PipelineError;
  timings: Partial<Record<StageId, number>>;
  usedCache: boolean;
  provider?: string;
  statusMessage?: string;
}

export interface SessionMeta {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface StoredLookup {
  id: string;
  sessionId: string;
  text: string;
  label: ClassificationLabel;
  result: LookupResult;
  createdAt: number;
  saved: boolean;
}

export interface MemoryVector {
  id: string;
  sessionId: string;
  lookupId: string;
  text: string;
  summary: string;
  embedding: number[];
  embeddingModel: string;
  createdAt: number;
}

export interface SavedEntry {
  id: string;
  savedAt: number;
  result: LookupResult;
  note?: string;
}

export interface CachedLookup {
  key: string;
  result: LookupResult;
  createdAt: number;
  expiresAt: number;
}

export interface EmbeddingCacheRecord {
  key: string;
  model: string;
  embedding: number[];
  createdAt: number;
}

export interface WiktionaryCacheRecord {
  term: string;
  entries: DictionaryEntry[];
  fetchedAt: number;
}

export interface AppSettings {
  apiKey: string;
  cloudEnabled: boolean;
  consentToCloud: boolean;
  dictionarySource: DictionarySourceSetting;
  embeddingsEnabled: boolean;
  modelChain: string[];
  classifierChain: string[];
  featureLocalClassifier: boolean;
  featureWhisper: boolean;
  theme: 'light' | 'dark' | 'system';
  dailyRequestCap: number;
}

export interface DictionaryStats {
  entryCount: number;
  version: string;
  sources: string[];
}
