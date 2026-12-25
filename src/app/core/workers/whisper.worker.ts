/// <reference lib="webworker" />
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

type Request = {
  type: 'transcribe';
  id: string;
  audio: Float32Array;
  sampleRate: number;
  model: string;
};

const ctx = self as unknown as DedicatedWorkerGlobalScope;
env.allowLocalModels = false;
env.useBrowserCache = true;

let transcriber: AutomaticSpeechRecognitionPipeline | null = null;
let activeModel = '';

function resampleTo16k(audio: Float32Array, sampleRate: number): Float32Array {
  if (sampleRate === 16000) return audio;
  const ratio = 16000 / sampleRate;
  const length = Math.floor(audio.length * ratio);
  const output = new Float32Array(length);
  for (let index = 0; index < length; index += 1) {
    const source = index / ratio;
    const left = Math.floor(source);
    const right = Math.min(left + 1, audio.length - 1);
    const fraction = source - left;
    output[index] = (audio[left] ?? 0) * (1 - fraction) + (audio[right] ?? 0) * fraction;
  }
  return output;
}

async function getTranscriber(model: string): Promise<AutomaticSpeechRecognitionPipeline> {
  if (transcriber && activeModel === model) return transcriber;
  ctx.postMessage({ type: 'progress', status: `Loading ${model}`, progress: 0 });
  transcriber = await pipeline('automatic-speech-recognition', model, {
    dtype: 'q8',
    progress_callback: (report: { status?: string; progress?: number; file?: string }) => {
      ctx.postMessage({
        type: 'progress',
        status: report.status ?? 'Loading speech model',
        progress: typeof report.progress === 'number' ? report.progress : undefined,
        file: report.file,
      });
    },
  } as Parameters<typeof pipeline>[2]);
  activeModel = model;
  return transcriber;
}

ctx.onmessage = async (event: MessageEvent<Request>) => {
  const request = event.data;
  if (request.type !== 'transcribe') return;
  try {
    const pipe = await getTranscriber(request.model);
    const audio = resampleTo16k(request.audio, request.sampleRate);
    const result = await pipe(audio, { chunk_length_s: 30, stride_length_s: 5 });
    const text = Array.isArray(result)
      ? result.map((item) => item.text).join(' ')
      : result.text;
    ctx.postMessage({ type: 'result', id: request.id, text });
  } catch (error) {
    ctx.postMessage({
      type: 'error',
      id: request.id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
