import { environment } from '../../../environments/environment';
import { MODEL_CONFIG } from './model-config';

export const FEATURE_FLAGS = {
  localClassifier: environment.features.localClassifier,
  whisperStt: environment.features.whisperStt,
  webgpuEmbeddings: environment.features.webgpuEmbeddings,
  remoteDictionaryFallback: environment.features.remoteDictionaryFallback,
  debugRoute: true,
} as const;

export { MODEL_CONFIG };
