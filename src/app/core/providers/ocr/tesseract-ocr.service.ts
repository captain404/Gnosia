import { Injectable, signal } from '@angular/core';

export interface OcrProgress {
  state: 'idle' | 'preparing' | 'loading' | 'recognizing' | 'done' | 'error' | 'cancelled';
  message: string;
  progress: number;
  text: string;
  error?: string;
}

interface TesseractWorker {
  recognize(image: Blob | string): Promise<{ data: { text: string } }>;
  terminate(): Promise<unknown>;
}

@Injectable({ providedIn: 'root' })
export class OcrService {
  readonly progress = signal<OcrProgress>({ state: 'idle', message: '', progress: 0, text: '' });
  private worker: TesseractWorker | null = null;
  private cancelled = false;

  async recognize(file: File, signal?: AbortSignal): Promise<string> {
    this.cancelled = false;
    this.progress.set({ state: 'preparing', message: 'Preparing image', progress: 0.02, text: '' });

    const abort = () => {
      this.cancelled = true;
      void this.worker?.terminate();
      this.worker = null;
    };
    signal?.addEventListener('abort', abort, { once: true });

    try {
      const { createWorker } = await import('tesseract.js');
      if (this.cancelled) throw new DOMException('Aborted', 'AbortError');
      this.progress.set({ state: 'loading', message: 'Loading OCR engine', progress: 0.05, text: '' });
      const worker = await createWorker('eng', 1, {
        logger: (message: { status?: string; progress?: number }) => {
          const state = message.status === 'recognizing text' ? 'recognizing' : 'loading';
          this.progress.set({
            state,
            message: message.status ? this.prettyStatus(message.status) : 'Working',
            progress: Math.max(0.05, message.progress ?? 0.1),
            text: this.progress().text,
          });
        },
      }) as unknown as TesseractWorker;
      this.worker = worker;
      if (this.cancelled) {
        await worker.terminate();
        throw new DOMException('Aborted', 'AbortError');
      }
      this.progress.set({ state: 'recognizing', message: 'Reading text from image', progress: 0.2, text: '' });
      const result = await worker.recognize(file);
      const text = result.data.text.replace(/\n{3,}/g, '\n\n').trim();
      this.progress.set({ state: 'done', message: 'Text extracted', progress: 1, text });
      await worker.terminate();
      this.worker = null;
      return text;
    } catch (error) {
      if (signal?.aborted || this.cancelled) {
        this.progress.set({ state: 'cancelled', message: 'OCR cancelled', progress: 0, text: '' });
        throw new DOMException('Aborted', 'AbortError');
      }
      const message = error instanceof Error ? error.message : 'OCR failed.';
      this.progress.set({ state: 'error', message, progress: 0, text: '', error: message });
      throw new Error(message);
    } finally {
      signal?.removeEventListener('abort', abort);
    }
  }

  async cancel(): Promise<void> {
    this.cancelled = true;
    await this.worker?.terminate();
    this.worker = null;
    this.progress.set({ state: 'cancelled', message: 'OCR cancelled', progress: 0, text: '' });
  }

  private prettyStatus(status: string): string {
    return status.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
}
