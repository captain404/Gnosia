/// <reference lib="webworker" />
import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';

type EmbedRequest = {
  type: 'embed';
  id: string;
  texts: string[];
  model: string;
  preferWebGpu: boolean;
};

type WorkerRequest = EmbedRequest | { type: 'warmup'; model: string; preferWebGpu: boolean };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

env.allowLocalModels = false;
env.useBrowserCache = true;

let extractor: FeatureExtractionPipeline | null = null;
let activeModel = '';

async function getExtractor(model: string, preferWebGpu: boolean): Promise<FeatureExtractionPipeline> {
  if (extractor && activeModel === model) return extractor;
  let webgpu = false;
  if (preferWebGpu && typeof navigator !== 'undefined' && 'gpu' in navigator) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      webgpu = !!adapter;
      if (!adapter) {
        ctx.postMessage({ type: 'progress', status: 'WebGPU adapter unavailable; using WASM', progress: 0 });
      }
    } catch {
      webgpu = false;
    }
  }
  const devices: Array<'webgpu' | 'wasm'> = webgpu ? ['webgpu', 'wasm'] : ['wasm'];
  let lastError: unknown = null;
  for (const device of devices) {
    try {
      ctx.postMessage({ type: 'progress', status: `Loading ${model} (${device})`, progress: 0 });
      extractor = await pipeline('feature-extraction', model, {
        device,
        dtype: 'q8',
        progress_callback: (report: { status?: string; progress?: number; file?: string }) => {
          ctx.postMessage({
            type: 'progress',
            status: report.status ?? 'Loading model',
            progress: typeof report.progress === 'number' ? report.progress : undefined,
            file: report.file,
          });
        },
      } as Parameters<typeof pipeline>[2]);
      activeModel = model;
      ctx.postMessage({ type: 'device', device });
      return extractor;
    } catch (error) {
      lastError = error;
      extractor = null;
      ctx.postMessage({ type: 'progress', status: `${device} failed; trying fallback`, progress: 0 });
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

ctx.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'warmup') {
    try {
      await getExtractor(request.model, request.preferWebGpu);
      ctx.postMessage({ type: 'warmup-complete' });
    } catch (error) {
      ctx.postMessage({ type: 'error', id: 'warmup', message: error instanceof Error ? error.message : String(error) });
    }
    return;
  }

  const { id, texts, model, preferWebGpu } = request;
  try {
    const pipe = await getExtractor(model, preferWebGpu);
    const output = await pipe(texts, { pooling: 'mean', normalize: true });
    const vectors = output.tolist() as number[][];
    ctx.postMessage({ type: 'result', id, vectors });
  } catch (error) {
    ctx.postMessage({
      type: 'error',
      id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
