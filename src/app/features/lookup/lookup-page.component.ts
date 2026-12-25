import {
  ChangeDetectionStrategy, Component, computed, effect, inject, signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { APP_CONFIG } from '../../core/config/app-config';
import { LookupRequest, PipelineError, SenseSelection } from '../../core/models';
import { PipelineOrchestratorService } from '../../core/services/pipeline-orchestrator.service';
import { PipelineStore } from '../../core/services/pipeline-store.service';
import { SessionStoreService } from '../../core/services/session-store.service';
import { SettingsService } from '../../core/services/settings.service';
import { SenseSelectorService } from '../../core/services/sense-selector.service';
import { IconComponent } from '../../shared/ui/icon.component';
import { resultToMarkdown } from '../../shared/result-markdown';
import { LookupComposerComponent, ComposerSubmission } from './components/lookup-composer.component';
import { StageProgressComponent } from './components/stage-progress.component';
import { DictionaryCardComponent } from './components/dictionary-card.component';
import { ContextualCardComponent } from './components/contextual-card.component';

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `lookup-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

@Component({
  selector: 'app-lookup-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe, RouterLink, IconComponent, LookupComposerComponent, StageProgressComponent,
    DictionaryCardComponent, ContextualCardComponent,
  ],
  templateUrl: './lookup-page.component.html',
  styleUrl: './lookup-page.component.scss',
})
export class LookupPageComponent {
  readonly store = inject(PipelineStore);
  readonly settings = inject(SettingsService);
  readonly sessions = inject(SessionStoreService);
  private readonly orchestrator = inject(PipelineOrchestratorService);
  readonly senseSelector = inject(SenseSelectorService);
  private readonly snackbar = inject(MatSnackBar);

  readonly saved = signal(false);
  readonly lastRequest = signal<LookupRequest | null>(null);
  readonly result = computed(() => this.store.result());
  readonly selection = computed(() => this.store.state().senseSelection ?? this.result()?.senseSelection);
  readonly error = computed(() => this.store.error());
  readonly running = computed(() => this.store.isRunning());
  readonly showEmpty = computed(() => !this.result() && !this.running() && !this.error());
  readonly dictionarySources = computed(() => [...new Set((this.result()?.entries ?? []).map((entry) => entry.source === 'wordnet' ? 'WordNet 3.0' : 'Wiktionary'))]);

  constructor() {
    effect(() => {
      const result = this.result();
      if (!result) {
        this.saved.set(false);
        return;
      }
      void this.sessions.isSaved(result.id).then((value) => this.saved.set(value));
    });
  }

  onComposerSubmit(submission: ComposerSubmission): void {
    void this.perform(submission.text, submission.kind);
  }

  onCancel(): void {
    this.orchestrator.cancel();
  }

  async perform(text: string, kind: LookupRequest['kind'], bypassCache = false): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) return;
    const sessionId = await this.sessions.ensureSession(trimmed);
    const request: LookupRequest = {
      id: newId(),
      kind,
      text: trimmed,
      sessionId,
      createdAt: Date.now(),
      options: { targetLanguage: 'en', regenerate: bypassCache },
    };
    this.lastRequest.set(request);
    await this.orchestrator.run(request, { bypassCache });
  }

  retry(): void {
    const request = this.lastRequest();
    if (request) {
      const next: LookupRequest = { ...request, id: newId(), createdAt: Date.now() };
      this.lastRequest.set(next);
      void this.orchestrator.run(next, { bypassCache: true });
    }
  }

  useLocalOnly(): void {
    this.settings.update({ cloudEnabled: false });
    this.retry();
  }

  allowCloudAndRetry(): void {
    this.settings.grantCloudConsent();
    this.retry();
  }

  onSenseSelected(event: { entryId: string; senseId: string }): void {
    const current = this.selection();
    if (!current) return;
    const selection: SenseSelection = this.senseSelector.chooseManually(current, event.senseId, event.entryId);
    this.store.updateSelection(selection);
  }

  onTermSelected(term: string): void {
    void this.perform(term, 'text');
  }

  onShowStored(id: string): void {
    const lookup = this.sessions.currentLookups().find((item) => item.id === id);
    if (lookup) {
      this.store.showStored(lookup.result);
      this.saved.set(lookup.saved);
    }
  }

  async toggleSave(): Promise<void> {
    const result = this.result();
    if (!result) return;
    const saved = await this.sessions.toggleSaved(result);
    this.saved.set(saved);
    this.snackbar.open(saved ? 'Saved to library' : 'Removed from library', 'Dismiss', { duration: 2200 });
  }

  async copyMarkdown(): Promise<void> {
    const result = this.result();
    if (!result) return;
    const markdown = resultToMarkdown(result);
    try {
      await navigator.clipboard.writeText(markdown);
      this.snackbar.open('Copied as Markdown', 'Dismiss', { duration: 1800 });
    } catch {
      this.snackbar.open('Clipboard access was denied', 'Dismiss', { duration: 2500 });
    }
  }

  regenerate(): void {
    const result = this.result();
    if (result) void this.perform(result.normalized.text, 'text', true);
  }

  speak(): void {
    const result = this.result();
    if (!result || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const context = result.contextResult;
    const text = context
      ? `${context.headword}. ${context.contextualMeaning}`
      : result.entries[0]
        ? `${result.entries[0].lemma}. ${result.entries[0].senses[0]?.gloss ?? ''}`
        : result.normalized.text;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    speechSynthesis.speak(utterance);
  }

  recoveryLabel(error: PipelineError): string {
    switch (error.recovery) {
      case 'settings': return 'Open settings';
      case 'consent': return 'Review consent';
      case 'local': return 'Use local mode';
      case 'edit': return 'Edit input';
      default: return 'Try again';
    }
  }

  errorDetail(error: PipelineError): string {
    return error.detail ?? '';
  }

  selectedSenseText(): string {
    const result = this.result();
    const sense = result?.entries.flatMap((entry) => entry.senses).find((item) => item.id === this.selection()?.chosenSenseId);
    return sense?.gloss ?? '';
  }

  protected readonly maxInput = APP_CONFIG.maxInputChars;
  protected readonly cacheTtlLabel = '3 days';
}
