import { environment } from '../../../environments/environment';

export const MODEL_CONFIG = {
  classifierModels: environment.openRouter.classifierModels,
  textModels: environment.openRouter.textModels,
  timeoutMs: environment.openRouter.timeoutMs,
  openRouterBaseUrl: environment.openRouter.baseUrl,
  placeholderApiKey: 'YOUR_OPENROUTER_API_KEY',
} as const;
