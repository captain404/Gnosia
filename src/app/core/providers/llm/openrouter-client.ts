import { ProviderError } from '../provider-error';

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenRouterCallOptions {
  models: string[];
  messages: OpenRouterMessage[];
  temperature: number;
  maxTokens: number;
  schemaName: string;
  schema: Record<string, unknown>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface OpenRouterCallResult {
  content: string;
  model: string;
  provider: string;
  attempts: Array<{ model: string; error?: string; durationMs: number }>;
}

interface OpenRouterResponse {
  model?: string;
  provider?: string;
  choices?: Array<{
    message?: { content?: string | null };
    finish_reason?: string;
  }>;
  error?: { message?: string; code?: number };
}

function errorCodeForStatus(status: number): ProviderError['code'] {
  if (status === 401 || status === 403) return 'AUTH';
  if (status === 429) return 'RATE_LIMIT';
  if (status === 408 || status === 504) return 'TIMEOUT';
  return 'NETWORK';
}

export class OpenRouterClient {
  private readonly attempts: Array<{ model: string; error?: string; durationMs: number }> = [];

  constructor(
    private readonly apiKey: string,
    private readonly options: {
      baseUrl: string;
      siteUrl: string;
      siteName: string;
      timeoutMs: number;
    },
  ) {}

  get lastAttempts(): Array<{ model: string; error?: string; durationMs: number }> {
    return [...this.attempts];
  }

  async completeJson(options: OpenRouterCallOptions): Promise<OpenRouterCallResult> {
    if (!this.apiKey || this.apiKey === 'YOUR_OPENROUTER_API_KEY') {
      throw new ProviderError('AUTH', 'No OpenRouter API key is configured.', { provider: 'openrouter' });
    }
    const models = options.models.filter((model) => model && model.trim().length > 0);
    if (models.length === 0) {
      throw new ProviderError('PROVIDER_EXHAUSTED', 'No models are configured.', { provider: 'openrouter' });
    }

    let lastError: ProviderError | null = null;
    for (const model of models) {
      const started = performance.now();
      try {
        const content = await this.callModel(model, options);
        this.attempts.push({ model, durationMs: Math.round(performance.now() - started) });
        return { content, model, provider: 'openrouter', attempts: this.lastAttempts };
      } catch (error) {
        const providerError = error instanceof ProviderError
          ? error
          : new ProviderError('NETWORK', error instanceof Error ? error.message : String(error), { provider: 'openrouter', model });
        this.attempts.push({
          model,
          error: `${providerError.code}: ${providerError.message}`,
          durationMs: Math.round(performance.now() - started),
        });
        lastError = providerError;
        if (providerError.code === 'AUTH') break;
      }
    }

    if (lastError?.code === 'AUTH') throw lastError;
    throw new ProviderError(
      'PROVIDER_EXHAUSTED',
      lastError?.message ?? 'All configured models failed.',
      { provider: 'openrouter' },
    );
  }

  private async callModel(model: string, options: OpenRouterCallOptions): Promise<string> {
    const body = {
      model,
      messages: options.messages,
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      stream: false,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: options.schemaName,
          strict: true,
          schema: options.schema,
        },
      },
    };

    let response = await this.request(body, options);
    if ((response.status === 400 || response.status === 422) && response.needsFormatFallback) {
      const { response_format: _ignored, ...fallbackBody } = body;
      void _ignored;
      response = await this.request(fallbackBody, options);
    }

    if (!response.ok) {
      const detail = response.text.slice(0, 500);
      throw new ProviderError(errorCodeForStatus(response.status), `${response.status}: ${detail}`, {
        status: response.status,
        provider: 'openrouter',
        model,
        retryable: response.status === 429 || response.status === 408 || response.status >= 500,
      });
    }

    const data = response.data;
    if (data.error) {
      throw new ProviderError('INVALID_OUTPUT', data.error.message ?? 'Provider returned an error.', {
        provider: 'openrouter',
        model,
        retryable: true,
      });
    }
    const content = data.choices?.[0]?.message?.content;
    if (!content || typeof content !== 'string') {
      throw new ProviderError('INVALID_OUTPUT', 'The provider returned an empty response.', {
        provider: 'openrouter',
        model,
        retryable: true,
      });
    }
    return content;
  }

  private async request(
    body: Record<string, unknown>,
    options: OpenRouterCallOptions,
  ): Promise<{ ok: boolean; status: number; data: OpenRouterResponse; text: string; needsFormatFallback: boolean }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? this.options.timeoutMs);
    const onAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const response = await fetch(`${this.options.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': this.options.siteUrl,
          'X-Title': this.options.siteName,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      let data: OpenRouterResponse = {};
      try {
        data = JSON.parse(text) as OpenRouterResponse;
      } catch {
        data = {};
      }
      return {
        ok: response.ok,
        status: response.status,
        data,
        text,
        needsFormatFallback: text.includes('response_format') || text.includes('json_schema'),
      };
    } catch (error) {
      if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ProviderError('TIMEOUT', 'The request timed out.', { provider: 'openrouter' });
      }
      throw new ProviderError('NETWORK', error instanceof Error ? error.message : 'Network request failed.', {
        provider: 'openrouter',
      });
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', onAbort);
    }
  }
}
