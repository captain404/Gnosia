import { ContextBundle } from '../../models';

export interface RepairInfo {
  rawOutput: string;
  issues: string;
}

export interface TextGenerationRequest {
  context: ContextBundle;
  repair?: RepairInfo;
  signal?: AbortSignal;
}

export interface TextGenerationResult {
  raw: string;
  model: string;
  provider: string;
  attempts: Array<{ model: string; error?: string; durationMs: number }>;
  durationMs: number;
}

export interface TextGenerationProvider {
  generate(request: TextGenerationRequest): Promise<TextGenerationResult>;
}
