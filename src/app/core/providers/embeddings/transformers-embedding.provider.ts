import { Injectable, signal } from '@angular/core';
import { APP_CONFIG } from '../../config/app-config';
import { db } from '../../db/app-database';
import { EmbeddingProvider } from './embedding.interface';

interface PendingRequest {
  resolve: (vectors: number[][]) => void;
  reject: (error: Error) => void;
  signal?: AbortSignal;
}

export interface EmbeddingStatus {
  state: 'idle' | 'loading' | 'ready' | 'error';
  message: string;
  progress: number | null;
  device: 'webgpu' | 'wasm' | 'unknown';
}

@Injectable({ providedIn: 'root' })
export class TransformersEmbeddingProvider implements EmbeddingProvider {
  readonly model = APP_CONFIG.embedding.model;
  readonly status = signal<EmbeddingStatus>({ state: 'idle', message: 'Embedding model not loaded', progress: null, device: 'unknown' });

  private worker: Worker | null = null;
  private readonly pending = new Map<string, PendingRequest>();
  private sequence = 0;

  async embed(texts: string[], signal?: AbortSignal): Promise<Float32Array[]> {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (typeof Worker === 'undefined') throw new Error('Web Workers are not available.');

    const results: number[][] = new Array<number[]>(texts.length);
    const missing: Array<{ index: number; text: string }> = [];

    for (let index = 0; index < texts.length; index += 1) {
      const cacheKey = `${this.model}::${texts[index]}`;
      const cached = await db.embeddingCache.get(cacheKey);
      if (cached) {
        results[index] = cached.embedding;
      } else {
        missing.push({ index, text: texts[index] });
      }
    }

    if (missing.length > 0) {
      const vectors = await this.embedUncached(missing.map((item) => item.text), signal);
      vectors.forEach((vector, vectorIndex) => {
        const item = missing[vectorIndex];
        if (!item) return;
        const array = Array.from(vector);
        results[item.index] = array;
        void db.embeddingCache.put({
          key: `${this.model}::${item.text}`,
          model: this.model,
          embedding: array,
          createdAt: Date.now(),
        });
      });
    }

    return results.map((vector) => Float32Array.from(vector));
  }

  private embedUncached(texts: string[], signal?: AbortSignal): Promise<Float32Array[]> {
    const worker = this.ensureWorker();
    const id = `embed-${this.sequence++}`;
    const preferWebGpu = APP_CONFIG.embedding.dimensions > 0
      && typeof navigator !== 'undefined'
      && 'gpu' in navigator;

    return new Promise<Float32Array[]>((resolve, reject) => {
      const abort = () => {
        this.pending.delete(id);
        this.status.set({ state: 'idle', message: 'Embedding cancelled', progress: null, device: 'unknown' });
        reject(new DOMException('Aborted', 'AbortError'));
      };
      if (signal) {
        if (signal.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        signal.addEventListener('abort', abort, { once: true });
      }
      this.pending.set(id, {
        resolve: (vectors) => {
          signal?.removeEventListener('abort', abort);
          resolve(vectors.map((vector) => Float32Array.from(vector)));
        },
        reject: (error) => {
          signal?.removeEventListener('abort', abort);
          reject(error);
        },
        ...(signal ? { signal } : {}),
      });
      worker.postMessage({
        type: 'embed',
        id,
        texts,
        model: this.model,
        preferWebGpu,
      });
    });
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('../../workers/embedding.worker', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        type: string;
        id?: string;
        vectors?: number[][];
        message?: string;
        status?: string;
        progress?: number;
        file?: string;
        device?: string;
      };
      if (data.type === 'progress') {
        const current = this.status();
        this.status.set({
          state: 'loading',
          message: data.status ?? 'Loading embedding model',
          progress: data.progress ?? null,
          device: current.device,
        });
        return;
      }
      if (data.type === 'device') {
        const device = data.device === 'webgpu' || data.device === 'wasm' ? data.device : 'unknown';
        this.status.update((status) => ({ ...status, device }));
        return;
      }
      if (data.type === 'result' && data.id && data.vectors) {
        this.status.update((status) => ({ state: 'ready', message: 'Embedding model ready', progress: 1, device: status.device }));
        this.pending.get(data.id)?.resolve(data.vectors);
        this.pending.delete(data.id);
        return;
      }
      if (data.type === 'error' && data.id) {
        this.status.set({ state: 'error', message: data.message ?? 'Embedding failed', progress: null, device: 'unknown' });
        this.pending.get(data.id)?.reject(new Error(data.message ?? 'Embedding failed'));
        this.pending.delete(data.id);
      }
    };
    worker.onerror = (event) => {
      this.status.set({ state: 'error', message: event.message || 'Embedding worker crashed', progress: null, device: 'unknown' });
      for (const [id, request] of this.pending) {
        request.reject(new Error(event.message || 'Embedding worker crashed'));
        this.pending.delete(id);
      }
    };
    this.worker = worker;
    return worker;
  }
}
