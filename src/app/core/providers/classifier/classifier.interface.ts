import { Classification, NormalizedInput, SenseSelection } from '../../models';

export interface ClassificationRequest {
  normalized: NormalizedInput;
  dictionaryHit: boolean;
  signal?: AbortSignal;
}

export interface SenseOption {
  senseId: string;
  entryId: string;
  partOfSpeech: string;
  gloss: string;
}

export interface SensePickRequest {
  term: string;
  context: string;
  senses: SenseOption[];
  signal?: AbortSignal;
}

export interface SensePickResult {
  senseId: string | null;
  confidence: number;
  rationale?: string;
}

export interface ClassifierProvider {
  classify(request: ClassificationRequest): Promise<Classification>;
  pickSense?(request: SensePickRequest): Promise<SensePickResult>;
}
