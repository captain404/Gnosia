import { Injectable, signal } from '@angular/core';
import { APP_CONFIG } from '../../config/app-config';

export interface SpeechState {
  state: 'idle' | 'requesting' | 'recording' | 'transcribing' | 'done' | 'error';
  mode: 'web-speech' | 'whisper' | 'none';
  message: string;
  progress: number | null;
}

interface WhisperWorkerResult {
  type: 'result' | 'error' | 'progress';
  id?: string;
  text?: string;
  message?: string;
  status?: string;
  progress?: number;
}

@Injectable({ providedIn: 'root' })
export class SpeechService {
  readonly state = signal<SpeechState>({ state: 'idle', mode: 'none', message: '', progress: null });
  readonly transcript = signal('');
  readonly interim = signal('');
  readonly isRecording = signal(false);

  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private recognition: SpeechRecognition | null = null;
  private chunks: Blob[] = [];
  private finalText = '';
  private mode: 'web-speech' | 'whisper' = 'web-speech';
  private whisperWorker: Worker | null = null;

  get webSpeechSupported(): boolean {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  get mediaRecorderSupported(): boolean {
    return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  async start(preferWhisper: boolean, signal?: AbortSignal): Promise<void> {
    if (!this.mediaRecorderSupported) {
      this.state.set({ state: 'error', mode: 'none', message: 'Recording is not supported in this browser.', progress: null });
      throw new Error('Recording is not supported in this browser.');
    }
    this.finalText = '';
    this.transcript.set('');
    this.interim.set('');
    this.chunks = [];
    this.mode = preferWhisper || !this.webSpeechSupported ? 'whisper' : 'web-speech';
    this.state.set({ state: 'requesting', mode: this.mode, message: 'Requesting microphone permission', progress: null });

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      const denied = error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError');
      this.state.set({
        state: 'error',
        mode: this.mode,
        message: denied ? 'Microphone permission was denied. Enable it in browser settings.' : 'Could not access the microphone.',
        progress: null,
      });
      throw error;
    }

    if (signal?.aborted) {
      this.cleanupStream();
      throw new DOMException('Aborted', 'AbortError');
    }

    this.mediaRecorder = new MediaRecorder(this.stream);
    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.mediaRecorder.start(250);

    if (this.mode === 'web-speech') {
      this.startRecognition();
    }

    this.isRecording.set(true);
    this.state.set({
      state: 'recording',
      mode: this.mode,
      message: this.mode === 'web-speech' ? 'Listening… speak now' : 'Recording for local Whisper transcription',
      progress: null,
    });
  }

  async stop(): Promise<string> {
    if (!this.isRecording()) return this.transcript();
    this.isRecording.set(false);
    this.recognition?.stop();
    const blob = await this.stopRecorder();
    this.cleanupStream();

    if (this.mode === 'web-speech') {
      await new Promise((resolve) => setTimeout(resolve, 350));
      const text = (this.finalText || this.transcript()).trim();
      this.transcript.set(text);
      this.state.set({ state: 'done', mode: 'web-speech', message: text ? 'Transcript ready' : 'No speech detected', progress: 1 });
      return text;
    }

    if (!blob || blob.size === 0) {
      this.state.set({ state: 'error', mode: 'whisper', message: 'No audio was recorded.', progress: null });
      throw new Error('No audio was recorded.');
    }
    return this.transcribeWithWhisper(blob);
  }

  cancel(): void {
    this.isRecording.set(false);
    this.recognition?.abort();
    this.recognition = null;
    void this.stopRecorder();
    this.cleanupStream();
    this.whisperWorker?.terminate();
    this.whisperWorker = null;
    this.state.set({ state: 'idle', mode: 'none', message: 'Recording cancelled', progress: null });
  }

  private startRecognition(): void {
    const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Constructor) {
      this.mode = 'whisper';
      return;
    }
    const recognition = new Constructor();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const alternative = result?.[0];
        if (!alternative) continue;
        if (result.isFinal) {
          this.finalText += `${alternative.transcript} `;
        } else {
          interim += alternative.transcript;
        }
      }
      this.transcript.set(this.finalText.trim());
      this.interim.set(interim);
    };
    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      this.state.set({
        state: 'error',
        mode: 'web-speech',
        message: event.error === 'not-allowed'
          ? 'Microphone permission was denied.'
          : `Speech recognition error: ${event.error}`,
        progress: null,
      });
    };
    recognition.onend = () => {
      this.interim.set('');
    };
    recognition.start();
    this.recognition = recognition;
  }

  private stopRecorder(): Promise<Blob | null> {
    const recorder = this.mediaRecorder;
    if (!recorder) return Promise.resolve(this.chunks.length ? new Blob(this.chunks, { type: 'audio/webm' }) : null);
    return new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = this.chunks.length ? new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }) : null;
        this.mediaRecorder = null;
        resolve(blob);
      };
      if (recorder.state === 'inactive') {
        const blob = this.chunks.length ? new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }) : null;
        this.mediaRecorder = null;
        resolve(blob);
      } else {
        recorder.stop();
      }
    });
  }

  private async transcribeWithWhisper(blob: Blob): Promise<string> {
    this.state.set({ state: 'transcribing', mode: 'whisper', message: 'Loading Whisper model', progress: 0 });
    let audio: Float32Array;
    let sampleRate: number;
    try {
      const buffer = await blob.arrayBuffer();
      const audioContext = new AudioContext();
      const decoded = await audioContext.decodeAudioData(buffer.slice(0));
      audio = Float32Array.from(decoded.getChannelData(0));
      sampleRate = decoded.sampleRate;
      await audioContext.close();
    } catch {
      this.state.set({ state: 'error', mode: 'whisper', message: 'The recorded audio could not be decoded.', progress: null });
      throw new Error('The recorded audio could not be decoded.');
    }

    const worker = this.ensureWhisperWorker();
    const id = `whisper-${Date.now()}`;
    return new Promise<string>((resolve, reject) => {
      const onMessage = (event: MessageEvent<WhisperWorkerResult>) => {
        const data = event.data;
        if (data.type === 'progress') {
          this.state.set({
            state: 'transcribing',
            mode: 'whisper',
            message: data.status ?? 'Loading Whisper model',
            progress: data.progress ?? null,
          });
          return;
        }
        if (data.type === 'result' && data.id === id) {
          worker.removeEventListener('message', onMessage);
          const text = (data.text ?? '').trim();
          this.transcript.set(text);
          this.state.set({ state: 'done', mode: 'whisper', message: text ? 'Transcript ready' : 'No speech detected', progress: 1 });
          resolve(text);
        }
        if (data.type === 'error' && data.id === id) {
          worker.removeEventListener('message', onMessage);
          this.state.set({ state: 'error', mode: 'whisper', message: data.message ?? 'Whisper failed.', progress: null });
          reject(new Error(data.message ?? 'Whisper failed.'));
        }
      };
      worker.addEventListener('message', onMessage);
      worker.postMessage({
        type: 'transcribe',
        id,
        audio,
        sampleRate,
        model: APP_CONFIG.stt.whisperModel,
      });
    });
  }

  private ensureWhisperWorker(): Worker {
    if (this.whisperWorker) return this.whisperWorker;
    const worker = new Worker(new URL('../../workers/whisper.worker', import.meta.url), { type: 'module' });
    worker.onerror = (event) => {
      this.state.set({ state: 'error', mode: 'whisper', message: event.message || 'Whisper worker crashed.', progress: null });
    };
    this.whisperWorker = worker;
    return worker;
  }

  private cleanupStream(): void {
    this.recognition = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}
