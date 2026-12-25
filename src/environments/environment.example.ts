export interface FeatureFlagsConfig {
  localClassifier: boolean;
  whisperStt: boolean;
  webgpuEmbeddings: boolean;
  remoteDictionaryFallback: boolean;
}

export interface OpenRouterEnvironment {
  baseUrl: string;
  apiKey: string;
  siteUrl: string;
  siteName: string;
  classifierModels: string[];
  textModels: string[];
  timeoutMs: number;
}

export interface Environment {
  production: boolean;
  appName: string;
  promptVersion: string;
  openRouter: OpenRouterEnvironment;
  features: FeatureFlagsConfig;
}

export const environment: Environment = {
  production: false,
  appName: 'Gnosia',
  promptVersion: 'gnosia-prompt-v1',
  openRouter: {
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: 'YOUR_OPENROUTER_API_KEY',
    siteUrl: typeof location !== 'undefined' ? location.origin : 'http://localhost:4200',
    siteName: 'Gnosia',
    classifierModels: ['qwen/qwen3-30b-a3b-instruct-2507', 'openai/gpt-4o-mini'],
    textModels: [
      'deepseek/deepseek-chat-v3-0324',
      'qwen/qwen3-30b-a3b-instruct-2507',
      'openai/gpt-4o-mini',
      'openrouter/auto',
    ],
    timeoutMs: 30000,
  },
  features: {
    localClassifier: false,
    whisperStt: false,
    webgpuEmbeddings: true,
    remoteDictionaryFallback: false,
  },
};
