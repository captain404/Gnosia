import { PipelineError, PipelineErrorCode } from '../models';

export class ProviderError extends Error {
  readonly code: PipelineErrorCode;
  readonly status?: number;
  readonly provider: string;
  readonly model?: string;
  readonly retryable: boolean;

  constructor(
    code: PipelineErrorCode,
    message: string,
    options: { status?: number; provider?: string; model?: string; retryable?: boolean } = {},
  ) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.status = options.status;
    this.provider = options.provider ?? 'openrouter';
    this.model = options.model;
    this.retryable = options.retryable ?? ['RATE_LIMIT', 'TIMEOUT', 'NETWORK', 'INVALID_OUTPUT'].includes(code);
  }
}

export function mapProviderError(error: unknown): PipelineError {
  if (error instanceof ProviderError) {
    return {
      code: error.code,
      message: messageForCode(error.code),
      recovery: recoveryForCode(error.code),
      detail: `${error.provider}${error.model ? ` / ${error.model}` : ''}: ${error.message}`,
    };
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return { code: 'CANCELLED', message: 'Lookup cancelled.', recovery: 'retry' };
  }
  return {
    code: 'UNKNOWN',
    message: 'Something went wrong while building the result.',
    recovery: 'retry',
    detail: error instanceof Error ? error.message : String(error),
  };
}

function messageForCode(code: PipelineErrorCode): string {
  switch (code) {
    case 'AUTH': return 'The API key was rejected. Check it in Settings.';
    case 'RATE_LIMIT': return 'The model provider is rate-limiting requests. Try again shortly.';
    case 'TIMEOUT': return 'The model provider took too long to respond.';
    case 'NETWORK': return 'The model provider could not be reached. Check your connection.';
    case 'INVALID_OUTPUT': return 'The model returned an invalid result after a repair attempt.';
    case 'PROVIDER_EXHAUSTED': return 'All configured model providers failed. A dictionary fallback is shown if available.';
    case 'CONSENT_REQUIRED': return 'Cloud lookups need your consent before text leaves this device.';
    case 'EMPTY_INPUT': return 'Enter a word, phrase, or passage to look up.';
    case 'DICTIONARY_MISS': return 'No dictionary entry was found and cloud mode is unavailable.';
    case 'EMBEDDING_UNAVAILABLE': return 'Embeddings are unavailable; a simpler sense-selection method was used.';
    case 'MODEL_LOAD_FAILED': return 'The local model could not be loaded.';
    case 'STORAGE_FULL': return 'Browser storage is full. Clear old sessions or cache.';
    case 'OCR_FAILED': return 'The image text could not be read.';
    case 'STT_FAILED': return 'Speech could not be transcribed.';
    case 'PERMISSION_DENIED': return 'Permission was denied. Update your browser permissions and try again.';
    case 'CANCELLED': return 'Lookup cancelled.';
    default: return 'Something went wrong.';
  }
}

function recoveryForCode(code: PipelineErrorCode): PipelineError['recovery'] {
  switch (code) {
    case 'AUTH': return 'settings';
    case 'RATE_LIMIT':
    case 'TIMEOUT':
    case 'NETWORK':
    case 'PROVIDER_EXHAUSTED':
    case 'INVALID_OUTPUT':
    case 'UNKNOWN': return 'retry';
    case 'CONSENT_REQUIRED': return 'consent';
    case 'DICTIONARY_MISS':
    case 'EMBEDDING_UNAVAILABLE': return 'local';
    case 'EMPTY_INPUT': return 'edit';
    case 'PERMISSION_DENIED':
    case 'OCR_FAILED':
    case 'STT_FAILED': return 'edit';
    case 'STORAGE_FULL': return 'settings';
    case 'MODEL_LOAD_FAILED': return 'settings';
    default: return 'retry';
  }
}
