import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { APP_CONFIG } from '../../../core/config/app-config';
import { InputKind } from '../../../core/models';
import { OcrService } from '../../../core/providers/ocr/tesseract-ocr.service';
import { SpeechService } from '../../../core/providers/stt/speech.service';
import { IconComponent } from '../../../shared/ui/icon.component';

export interface ComposerSubmission {
  text: string;
  kind: InputKind;
}

@Component({
  selector: 'app-lookup-composer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <section class="composer gnosia-card">
      <div class="mode-tabs" role="tablist" aria-label="Input type">
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="mode() === tab.id"
            [class.active]="mode() === tab.id"
            (click)="setMode(tab.id)"
          >
            <app-icon [name]="tab.icon" [size]="17" />
            {{ tab.label }}
          </button>
        }
        <span class="mode-hint">{{ modeHint() }}</span>
      </div>

      <div class="composer-body">
        @if (mode() === 'text') {
          <label class="sr-only" for="lookup-text">Text to look up</label>
          <textarea
            id="lookup-text"
            class="lookup-text"
            [value]="text()"
            (input)="updateText($any($event.target).value)"
            (keydown)="onKeydown($event)"
            [attr.maxlength]="maxChars"
            rows="5"
            placeholder="Paste a word, idiom, jargon, phrase, or paragraph…"
            aria-describedby="composer-help"
          ></textarea>
        }

        @if (mode() === 'image') {
          <div
            class="dropzone"
            [class.dragging]="dragging()"
            (dragover)="onDragOver($event)"
            (dragleave)="onDragLeave($event)"
            (drop)="onDrop($event)"
          >
            @if (previewUrl()) {
              <img [src]="previewUrl()" alt="Selected image preview" />
              <div class="drop-actions">
                <button type="button" class="ghost-button" (click)="extractImageText()" [disabled]="ocrBusy() || running()">
                  <app-icon name="spark" [size]="16" /> {{ ocrBusy() ? 'Reading…' : 'Extract text again' }}
                </button>
                @if (ocrBusy()) {
                  <button type="button" class="ghost-button" (click)="ocr.cancel()">Cancel OCR</button>
                }
              </div>
            } @else {
              <app-icon name="image" [size]="30" />
              <p><strong>Drop an image here</strong> or choose a file. Text is read locally with Tesseract.js.</p>
              <div class="drop-actions">
                <label class="ghost-button">
                  Choose image
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/bmp" (change)="onImagePicked($event)" hidden />
                </label>
                <label class="ghost-button">
                  <app-icon name="image" [size]="16" /> Take photo
                  <input type="file" accept="image/*" capture="environment" (change)="onImagePicked($event)" hidden />
                </label>
              </div>
            }
          </div>
          @if (ocrBusy()) {
            <div class="progress-block">
              <div class="progress-label">
                <span>{{ ocr.progress().message }}</span>
                <span>{{ ((ocr.progress().progress || 0) * 100).toFixed(0) }}%</span>
              </div>
              <div class="progress-track"><span [style.width.%]="(ocr.progress().progress || 0) * 100"></span></div>
            </div>
          }
          @if (ocr.progress().state === 'error') {
            <p class="inline-error">{{ ocr.progress().message }}</p>
          }
        }

        @if (mode() === 'audio') {
          <div class="audio-panel">
            <div class="record-orb" [class.recording]="speech.isRecording()">
              <button
                type="button"
                (click)="toggleRecording()"
                [disabled]="running()"
                [attr.aria-label]="speech.isRecording() ? 'Stop recording' : 'Start recording'"
              >
                <app-icon [name]="speech.isRecording() ? 'stop' : 'mic'" [size]="26" />
              </button>
              <span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
            </div>
            <div class="audio-copy">
              <strong>{{ audioTitle() }}</strong>
              <span>{{ audioMessage() }}</span>
              @if (whisperEnabled() && speech.webSpeechSupported) {
                <label class="whisper-toggle">
                  <input type="checkbox" [checked]="useWhisper()" (change)="useWhisper.set($any($event.target).checked)" />
                  Use local Whisper for transcription (downloads a small model)
                </label>
              }
              @if (!speech.webSpeechSupported && !whisperEnabled()) {
                <span class="inline-error">Web Speech is unavailable in this browser. Enable the Whisper fallback in Settings.</span>
              }
              @if ((speech.interim() || speech.transcript()) && speech.isRecording()) {
                <span class="live-transcript">{{ speech.transcript() }} <em>{{ speech.interim() }}</em></span>
              }
            </div>
          </div>
          @if (speech.state().progress !== null) {
            <div class="progress-block">
              <div class="progress-label">
                <span>{{ speech.state().message }}</span>
                <span>{{ ((speech.state().progress || 0) * 100).toFixed(0) }}%</span>
              </div>
              <div class="progress-track"><span [style.width.%]="(speech.state().progress || 0) * 100"></span></div>
            </div>
          }
          @if (speech.state().state === 'error') {
            <p class="inline-error">{{ speech.state().message }}</p>
          }
        }

        @if (mode() !== 'text' && text()) {
          <div class="review-block">
            <div class="review-head">
              <span class="gnosia-kicker">{{ mode() === 'image' ? 'Extracted text — edit before lookup' : 'Transcript — edit before lookup' }}</span>
              <button type="button" class="gnosia-link-button" (click)="text.set('')">Clear</button>
            </div>
            <textarea
              class="lookup-text review"
              [value]="text()"
              (input)="updateText($any($event.target).value)"
              (keydown)="onKeydown($event)"
              [attr.maxlength]="maxChars"
              rows="5"
              placeholder="Extracted text will appear here."
            ></textarea>
          </div>
        }
      </div>

      <div class="composer-foot">
        @if (mode() === 'text') {
          <div class="samples" aria-label="Sample prompts">
            @for (sample of samples; track sample.label) {
              <button type="button" (click)="useSample(sample.text)" [title]="sample.hint">{{ sample.label }}</button>
            }
          </div>
        } @else {
          <span class="foot-note">{{ mode() === 'image' ? 'OCR runs locally in a Web Worker.' : 'Audio stays on-device unless your browser speech service is used.' }}</span>
        }
        <div class="foot-actions">
          <span class="char-count" [class.over]="text().length > maxChars">{{ text().length }} / {{ maxChars }}</span>
          @if (running()) {
            <button type="button" class="run-button cancel" (click)="cancel.emit()">
              <app-icon name="close" [size]="17" /> Cancel
            </button>
          } @else {
            <button
              type="button"
              class="run-button"
              [disabled]="!canSubmit() || speech.isRecording()"
              (click)="submitText()"
              id="composer-help"
            >
              <app-icon name="search" [size]="17" /> Look up
              <kbd>⌘↵</kbd>
            </button>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    .composer { overflow: hidden; }
    .mode-tabs { display: flex; align-items: center; gap: 3px; padding: 9px 12px; border-bottom: 1px solid var(--gnosia-line); background: var(--gnosia-surface-muted); }
    .mode-tabs button { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; color: var(--gnosia-muted); padding: 7px 11px; border-radius: 8px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .mode-tabs button:hover { color: var(--gnosia-ink); background: var(--gnosia-surface); }
    .mode-tabs button.active { background: var(--gnosia-surface); color: var(--gnosia-accent); box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
    .mode-hint { margin-left: auto; font-size: 0.68rem; color: var(--gnosia-muted); }
    .composer-body { padding: 18px 20px 4px; }
    .lookup-text { width: 100%; resize: vertical; min-height: 120px; border: 1px solid var(--gnosia-line); border-radius: 12px; background: var(--gnosia-surface-raised); color: var(--gnosia-ink); padding: 14px 15px; font-size: 0.96rem; line-height: 1.6; outline: none; transition: border-color 160ms ease; }
    .lookup-text:focus { border-color: var(--gnosia-accent); }
    .lookup-text::placeholder { color: var(--gnosia-muted); opacity: 0.8; }
    .review-block { margin-top: 14px; }
    .review-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
    .review-head .gnosia-link-button { font-size: 0.72rem; }
    .dropzone { border: 1.5px dashed var(--gnosia-line-strong); border-radius: 14px; padding: 26px 20px; display: flex; flex-direction: column; align-items: center; gap: 9px; text-align: center; color: var(--gnosia-muted); background: var(--gnosia-surface-raised); transition: border-color 160ms ease, background 160ms ease; }
    .dropzone.dragging { border-color: var(--gnosia-accent); background: var(--gnosia-accent-soft); }
    .dropzone p { margin: 0; font-size: 0.85rem; max-width: 46ch; }
    .dropzone img { max-width: 100%; max-height: 260px; border-radius: 10px; box-shadow: var(--gnosia-shadow-soft); }
    .drop-actions { display: flex; flex-wrap: wrap; gap: 7px; justify-content: center; }
    .ghost-button { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--gnosia-line-strong); background: var(--gnosia-surface); color: var(--gnosia-ink-soft); border-radius: 8px; padding: 6px 10px; font-size: 0.76rem; font-weight: 600; cursor: pointer; }
    .ghost-button:hover { background: var(--gnosia-surface-muted); }
    .ghost-button:disabled { opacity: 0.6; cursor: wait; }
    .progress-block { margin-top: 12px; }
    .progress-label { display: flex; justify-content: space-between; font-size: 0.69rem; color: var(--gnosia-muted); margin-bottom: 5px; }
    .progress-track { height: 4px; border-radius: 99px; background: var(--gnosia-line); overflow: hidden; }
    .progress-track span { display: block; height: 100%; background: var(--gnosia-accent); border-radius: inherit; transition: width 220ms ease; }
    .inline-error { color: var(--gnosia-red); font-size: 0.77rem; margin: 10px 0 0; }
    .audio-panel { display: flex; gap: 18px; align-items: center; padding: 14px 6px; }
    .record-orb { display: flex; flex-direction: column; align-items: center; gap: 6px; flex: none; }
    .record-orb button { width: 62px; height: 62px; border-radius: 50%; border: 1px solid var(--gnosia-line); background: var(--gnosia-surface-raised); color: var(--gnosia-accent); display: grid; place-items: center; cursor: pointer; box-shadow: var(--gnosia-shadow-soft); transition: transform 160ms ease, background 160ms ease; }
    .record-orb button:hover { transform: scale(1.04); }
    .record-orb.recording button { background: var(--gnosia-red); color: #fff; border-color: transparent; animation: glow 1.6s ease-in-out infinite; }
    .wave { display: flex; gap: 3px; height: 10px; align-items: center; }
    .wave i { width: 2px; height: 4px; background: var(--gnosia-line-strong); border-radius: 2px; }
    .record-orb.recording .wave i { background: var(--gnosia-accent); animation: wave 0.9s ease-in-out infinite; }
    .record-orb.recording .wave i:nth-child(2) { animation-delay: 0.1s; }
    .record-orb.recording .wave i:nth-child(3) { animation-delay: 0.2s; }
    .record-orb.recording .wave i:nth-child(4) { animation-delay: 0.3s; }
    .record-orb.recording .wave i:nth-child(5) { animation-delay: 0.4s; }
    .audio-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .audio-copy strong { font-family: var(--gnosia-serif); font-size: 1.05rem; }
    .audio-copy span { font-size: 0.79rem; color: var(--gnosia-muted); }
    .live-transcript { margin-top: 7px; color: var(--gnosia-ink) !important; font-size: 0.86rem !important; }
    .live-transcript em { color: var(--gnosia-muted); }
    .whisper-toggle { display: flex; align-items: center; gap: 6px; margin-top: 7px; font-size: 0.74rem !important; color: var(--gnosia-muted); }
    .composer-foot { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 20px 15px; flex-wrap: wrap; }
    .samples { display: flex; flex-wrap: wrap; gap: 5px; }
    .samples button { border: 1px solid var(--gnosia-line); background: var(--gnosia-surface-muted); color: var(--gnosia-muted); font-size: 0.7rem; padding: 3px 9px; border-radius: 999px; cursor: pointer; }
    .samples button:hover { color: var(--gnosia-accent); border-color: var(--gnosia-accent); }
    .foot-note { font-size: 0.7rem; color: var(--gnosia-muted); }
    .foot-actions { display: flex; align-items: center; gap: 10px; margin-left: auto; }
    .char-count { font-size: 0.66rem; color: var(--gnosia-muted); font-variant-numeric: tabular-nums; }
    .char-count.over { color: var(--gnosia-red); }
    .run-button { display: inline-flex; align-items: center; gap: 7px; border: 0; border-radius: 10px; background: var(--gnosia-ink); color: var(--gnosia-bg); padding: 9px 14px; font-weight: 650; font-size: 0.82rem; cursor: pointer; transition: transform 160ms ease, opacity 160ms ease; }
    .run-button:hover:not(:disabled) { transform: translateY(-1px); }
    .run-button:disabled { opacity: 0.45; cursor: not-allowed; }
    .run-button.cancel { background: var(--gnosia-red); color: #fff; }
    .run-button kbd { font-family: var(--gnosia-mono); font-size: 0.62rem; opacity: 0.6; border: 1px solid currentColor; border-radius: 4px; padding: 0 4px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    @keyframes glow { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--gnosia-red) 40%, transparent); } 50% { box-shadow: 0 0 0 9px transparent; } }
    @keyframes wave { 0%, 100% { height: 4px; } 50% { height: 10px; } }
    @media (max-width: 640px) {
      .mode-hint { display: none; }
      .composer-body { padding: 14px 14px 2px; }
      .composer-foot { padding: 10px 14px 13px; }
      .samples { max-width: 100%; }
      .audio-panel { align-items: flex-start; }
    }
  `,
})
export class LookupComposerComponent {
  readonly running = input(false);
  readonly whisperEnabled = input(false);
  readonly mockMode = input(false);
  readonly submit = output<ComposerSubmission>();
  readonly cancel = output<void>();

  readonly ocr = inject(OcrService);
  readonly speech = inject(SpeechService);

  readonly mode = signal<InputKind>('text');
  readonly text = signal('');
  readonly dragging = signal(false);
  readonly previewUrl = signal<string | null>(null);
  readonly useWhisper = signal(false);
  readonly maxChars = APP_CONFIG.maxInputChars;
  readonly samples = APP_CONFIG.samplePrompts;

  private imageFile: File | null = null;

  readonly tabs: Array<{ id: InputKind; label: string; icon: string }> = [
    { id: 'text', label: 'Text', icon: 'search' },
    { id: 'image', label: 'Image', icon: 'image' },
    { id: 'audio', label: 'Audio', icon: 'mic' },
  ];

  readonly ocrBusy = computed(() => ['preparing', 'loading', 'recognizing'].includes(this.ocr.progress().state));
  readonly canSubmit = computed(() => this.text().trim().length > 0 && this.text().length <= this.maxChars);
  readonly modeHint = computed(() => {
    switch (this.mode()) {
      case 'image': return 'OCR in a Web Worker';
      case 'audio': return this.speech.webSpeechSupported ? 'Web Speech or local Whisper' : 'Local Whisper fallback';
      default: return 'Ctrl / ⌘ + Enter to run';
    }
  });
  readonly audioTitle = computed(() => this.speech.isRecording() ? 'Listening…' : 'Record a short clip');
  readonly audioMessage = computed(() => {
    const state = this.speech.state();
    if (state.state === 'transcribing') return state.message;
    if (state.state === 'error') return state.message;
    if (this.speech.isRecording()) return state.mode === 'whisper' ? 'Recording for local Whisper transcription.' : 'Speak clearly; the transcript is editable.';
    if (state.state === 'done') return state.message;
    return this.speech.webSpeechSupported ? 'Uses your browser speech service when available.' : 'Web Speech is unavailable here.';
  });

  setMode(mode: InputKind): void {
    if (this.speech.isRecording()) this.speech.cancel();
    this.mode.set(mode);
  }

  updateText(value: string): void {
    this.text.set(value);
  }

  useSample(text: string): void {
    this.mode.set('text');
    this.text.set(text);
  }

  submitText(): void {
    if (!this.canSubmit() || this.running()) return;
    this.submit.emit({ text: this.text().trim(), kind: this.mode() });
  }

  onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      this.submitText();
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) void this.handleImage(file);
  }

  onImagePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) void this.handleImage(file);
  }

  async handleImage(file: File): Promise<void> {
    if (!file.type.startsWith('image/')) return;
    if (file.size > 15 * 1024 * 1024) {
      this.ocr.progress.set({ state: 'error', message: 'Please choose an image smaller than 15 MB.', progress: 0, text: '' });
      return;
    }
    if (this.previewUrl()) URL.revokeObjectURL(this.previewUrl()!);
    this.imageFile = file;
    this.previewUrl.set(URL.createObjectURL(file));
    this.text.set('');
    await this.extractImageText();
  }

  async extractImageText(): Promise<void> {
    if (!this.imageFile) return;
    try {
      const text = await this.ocr.recognize(this.imageFile);
      this.text.set(text);
    } catch {
      // The OCR service exposes the error state in the UI.
    }
  }

  async toggleRecording(): Promise<void> {
    if (this.speech.isRecording()) {
      try {
        const transcript = await this.speech.stop();
        if (transcript) this.text.set(transcript);
      } catch {
        // Error state is surfaced by the service.
      }
      return;
    }
    try {
      await this.speech.start(this.useWhisper() && this.whisperEnabled());
    } catch {
      // Error state is surfaced by the service.
    }
  }
}
