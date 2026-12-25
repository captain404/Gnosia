import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ClassificationLabel, LookupResult, SavedEntry } from '../../core/models';
import { SessionStoreService } from '../../core/services/session-store.service';
import { PipelineStore } from '../../core/services/pipeline-store.service';
import { IconComponent } from '../../shared/ui/icon.component';
import { resultToMarkdown } from '../../shared/result-markdown';

@Component({
  selector: 'app-library-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, IconComponent],
  template: `
    <div class="library-page">
      <header class="page-head">
        <div>
          <p class="gnosia-kicker">Saved library</p>
          <h1>Your collected words.</h1>
          <p class="lede">Saved results persist until you delete them. Session history and vectors are pruned after 3 days; the library is not.</p>
        </div>
        <div class="export-actions">
          <button type="button" class="action" (click)="exportJson()" [disabled]="!entries().length">
            <app-icon name="export" [size]="16" /> Export JSON
          </button>
          <button type="button" class="action" (click)="exportMarkdown()" [disabled]="!entries().length">
            <app-icon name="export" [size]="16" /> Export Markdown
          </button>
        </div>
      </header>

      <div class="filters gnosia-card">
        <label class="search-field">
          <app-icon name="search" [size]="18" />
          <input
            type="search"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
            placeholder="Search saved words, phrases, and passages…"
            aria-label="Search saved library"
          />
        </label>
        <div class="label-filters">
          <button type="button" [class.active]="filter() === 'all'" (click)="filter.set('all')">All</button>
          @for (label of labels; track label) {
            <button type="button" [class.active]="filter() === label" (click)="filter.set(label)">{{ label.replace('_', ' ') }}</button>
          }
        </div>
      </div>

      @if (entries().length) {
        <div class="saved-grid">
          @for (entry of filtered(); track entry.id) {
            <article class="saved-card gnosia-card">
              <button type="button" class="saved-main" (click)="open(entry.result)">
                <div class="saved-badges">
                  <span class="gnosia-badge accent">{{ entry.result.classification.label.replace('_', ' ') }}</span>
                  <span class="gnosia-badge" [class.green]="entry.result.kind === 'dictionary'">{{ entry.result.kind === 'dictionary' ? 'Dictionary fact' : 'Model interpretation' }}</span>
                  @if (entry.result.usedCache) { <span class="gnosia-badge gold">Cached</span> }
                </div>
                <h2>{{ titleFor(entry) }}</h2>
                <p>{{ excerpt(entry.result) }}</p>
                <div class="saved-meta">
                  <span>{{ entry.result.provider }}</span>
                  <span>{{ entry.savedAt | date: 'MMM d, y · HH:mm' }}</span>
                </div>
              </button>
              <div class="saved-actions">
                <button type="button" class="icon-button" (click)="open(entry.result)" title="Open result" aria-label="Open result">
                  <app-icon name="arrow" [size]="17" />
                </button>
                <button type="button" class="icon-button" (click)="copy(entry.result)" title="Copy Markdown" aria-label="Copy Markdown">
                  <app-icon name="copy" [size]="16" />
                </button>
                <button type="button" class="icon-button danger" (click)="remove(entry)" title="Delete saved entry" aria-label="Delete saved entry">
                  <app-icon name="trash" [size]="16" />
                </button>
              </div>
            </article>
          } @empty {
            <div class="no-results gnosia-card">
              <app-icon name="search" [size]="24" />
              <h2>No matching saved entries</h2>
              <p>Try a different term or clear the label filter.</p>
              <button type="button" class="action" (click)="resetFilters()">Clear filters</button>
            </div>
          }
        </div>
      } @else {
        <section class="empty gnosia-card">
          <div class="empty-mark"><app-icon name="library" [size]="30" /></div>
          <h2>Nothing saved yet</h2>
          <p>Save a dictionary card or contextual explanation and it will live here, even after session history is pruned.</p>
          <a class="action primary" href="/lookup">Start a lookup</a>
        </section>
      }
    </div>
  `,
  styleUrl: './library-page.component.scss',
})
export class LibraryPageComponent {
  readonly sessions = inject(SessionStoreService);
  private readonly store = inject(PipelineStore);
  private readonly router = inject(Router);
  private readonly snackbar = inject(MatSnackBar);

  readonly query = signal('');
  readonly filter = signal<ClassificationLabel | 'all'>('all');
  readonly labels: ClassificationLabel[] = ['single_word', 'idiom', 'slang', 'jargon', 'phrase', 'paragraph'];
  readonly entries = computed(() => this.sessions.savedEntries());
  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    const filter = this.filter();
    return this.entries().filter((entry) => {
      if (filter !== 'all' && entry.result.classification.label !== filter) return false;
      if (!query) return true;
      const haystack = [
        entry.result.normalized.text,
        entry.result.contextResult?.headword,
        entry.result.contextResult?.summary,
        entry.result.entries[0]?.lemma,
        entry.result.entries[0]?.senses[0]?.gloss,
      ].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(query);
    });
  });

  titleFor(entry: SavedEntry): string {
    return entry.result.contextResult?.headword
      ?? entry.result.entries[0]?.lemma
      ?? entry.result.normalized.text;
  }

  excerpt(result: LookupResult): string {
    const context = result.contextResult;
    if (context) return context.summary;
    const entry = result.entries[0];
    if (!entry) return result.normalized.text;
    const selected = entry.senses.find((sense) => sense.id === result.senseSelection?.chosenSenseId) ?? entry.senses[0];
    return selected?.gloss ?? result.normalized.text;
  }

  open(result: LookupResult): void {
    this.store.showStored(result);
    void this.router.navigate(['/lookup']);
  }

  async copy(result: LookupResult): Promise<void> {
    try {
      await navigator.clipboard.writeText(resultToMarkdown(result));
      this.snackbar.open('Copied as Markdown', 'Dismiss', { duration: 1800 });
    } catch {
      this.snackbar.open('Clipboard access was denied', 'Dismiss', { duration: 2200 });
    }
  }

  async remove(entry: SavedEntry): Promise<void> {
    if (typeof confirm !== 'undefined' && !confirm(`Delete “${this.titleFor(entry)}” from the library?`)) return;
    await this.sessions.removeSaved(entry.id);
    this.snackbar.open('Deleted from library', 'Dismiss', { duration: 1800 });
  }

  resetFilters(): void {
    this.query.set('');
    this.filter.set('all');
  }

  exportJson(): void {
    const payload = this.entries().map((entry) => ({
      savedAt: entry.savedAt,
      result: entry.result,
    }));
    this.download('gnosia-library.json', JSON.stringify(payload, null, 2), 'application/json');
    this.snackbar.open('Library exported as JSON', 'Dismiss', { duration: 1800 });
  }

  exportMarkdown(): void {
    const markdown = this.entries()
      .map((entry) => resultToMarkdown(entry.result))
      .join('\n\n---\n\n');
    this.download('gnosia-library.md', markdown, 'text/markdown');
    this.snackbar.open('Library exported as Markdown', 'Dismiss', { duration: 1800 });
  }

  private download(filename: string, content: string, type: string): void {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
