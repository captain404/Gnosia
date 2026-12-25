import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DictionaryEntry, SenseSelection } from '../../../core/models';
import { IconComponent } from '../../../shared/ui/icon.component';

@Component({
  selector: 'app-dictionary-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <article class="dictionary-card gnosia-card">
      <header class="card-head">
        <div class="head-main">
          <div class="badges">
            <span class="gnosia-badge green">Dictionary fact</span>
            <span class="gnosia-badge">{{ entries()[0].senses.length }} senses · {{ entries().length }} entries</span>
            @if (selection()?.ambiguous) {
              <span class="gnosia-badge gold">Ambiguous sense</span>
            }
          </div>
          <h1 class="headword">{{ headword() }}</h1>
          @if (pronunciation()) {
            <p class="pronunciation">{{ pronunciation() }}</p>
          }
        </div>
        <div class="source-stack">
          @for (source of sources(); track source) {
            <span class="source-badge">{{ source === 'wordnet' ? 'WordNet' : 'Wiktionary' }}</span>
          }
        </div>
      </header>

      @if (selection()?.ambiguous) {
        <div class="ambiguous-note">
          <app-icon name="spark" [size]="18" />
          <div>
            <strong>More than one reading is plausible.</strong>
            <span>{{ selection()?.rationale }} Choose a sense below to update the card.</span>
          </div>
        </div>
      }

      <div class="entries">
        @for (entry of orderedEntries(); track entry.id) {
          <section class="entry">
            <div class="entry-head">
              <span class="pos">{{ entry.partOfSpeech }}</span>
              <span class="gnosia-badge">{{ entry.source === 'wordnet' ? 'WordNet 3.0' : 'Wiktionary' }}</span>
            </div>
            <ol class="senses">
              @for (sense of entry.senses; track sense.id; let index = $index) {
                <li class="sense" [class.selected]="sense.id === selectedSenseId()">
                  <div class="sense-line">
                    <span class="sense-number">{{ index + 1 }}</span>
                    <div class="sense-body">
                      <p class="gloss">{{ sense.gloss }}</p>
                      @if (sense.register || sense.domain) {
                        <div class="meta-tags">
                          @if (sense.register) { <span class="gnosia-badge">{{ sense.register }}</span> }
                          @if (sense.domain) { <span class="gnosia-badge">{{ sense.domain }}</span> }
                        </div>
                      }
                      @if (sense.examples.length) {
                        <ul class="examples">
                          @for (example of sense.examples; track example) {
                            <li>“{{ example }}”</li>
                          }
                        </ul>
                      }
                      <div class="syn-ant">
                        @if (sense.synonyms.length) {
                          <span><b>Synonyms</b> {{ sense.synonyms.join(', ') }}</span>
                        }
                        @if (sense.antonyms.length) {
                          <span><b>Antonyms</b> {{ sense.antonyms.join(', ') }}</span>
                        }
                      </div>
                      @if (sense.id !== selectedSenseId()) {
                        <button type="button" class="use-sense" (click)="chooseSense(entry.id, sense.id)">
                          Use this sense
                        </button>
                      } @else {
                        <span class="selected-label"><app-icon name="check" [size]="13" /> Selected sense</span>
                      }
                    </div>
                  </div>
                </li>
              }
            </ol>
            <footer class="entry-foot">
              <span>{{ entry.attribution }}</span>
              <span>{{ entry.license }}</span>
              @if (entry.sourceUrl) {
                <a [href]="entry.sourceUrl" target="_blank" rel="noopener noreferrer">Source <app-icon name="external" [size]="13" /></a>
              }
            </footer>
          </section>
        }
      </div>

      <details class="why">
        <summary>Why this sense?</summary>
        <p>{{ selection()?.rationale || 'A single sense was available, so no disambiguation was required.' }}</p>
        @if (selection(); as sel) {
          <p class="why-meta">Method: {{ sel.method }} · Confidence {{ (sel.confidence * 100).toFixed(0) }}% · Margin {{ sel.margin.toFixed(2) }}</p>
        }
      </details>

      <footer class="card-actions">
        <button type="button" class="action primary" (click)="save.emit()">
          <app-icon name="save" [size]="17" /> {{ saved() ? 'Saved' : 'Save' }}
        </button>
        <button type="button" class="action" (click)="copy.emit()">
          <app-icon name="copy" [size]="17" /> Copy Markdown
        </button>
        <button type="button" class="action" (click)="speak.emit()">
          <app-icon name="mic" [size]="17" /> Speak
        </button>
        <button type="button" class="action" (click)="regenerate.emit()">
          <app-icon name="refresh" [size]="17" /> Look up again
        </button>
      </footer>
    </article>
  `,
  styles: `
    .dictionary-card { overflow: hidden; }
    .card-head { display: flex; justify-content: space-between; gap: 20px; padding: 26px 28px 20px; background: linear-gradient(180deg, var(--gnosia-surface-raised), var(--gnosia-surface)); border-bottom: 1px solid var(--gnosia-line); }
    .badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .headword { font-size: clamp(2.1rem, 4vw, 3rem); margin: 0; line-height: 1; }
    .pronunciation { font-family: var(--gnosia-mono); color: var(--gnosia-muted); font-size: 0.86rem; margin: 9px 0 0; }
    .source-stack { display: flex; flex-direction: column; gap: 5px; align-items: flex-end; flex: none; }
    .source-badge { font-size: 0.66rem; letter-spacing: 0.06em; text-transform: uppercase; font-weight: 700; color: var(--gnosia-muted); border: 1px solid var(--gnosia-line); padding: 3px 8px; border-radius: 999px; }
    .ambiguous-note { display: flex; gap: 11px; align-items: flex-start; padding: 13px 20px; background: var(--gnosia-gold-soft); color: var(--gnosia-ink-soft); border-bottom: 1px solid var(--gnosia-line); font-size: 0.82rem; }
    .ambiguous-note app-icon { color: var(--gnosia-gold); margin-top: 1px; }
    .ambiguous-note div { display: flex; flex-direction: column; gap: 2px; }
    .entries { padding: 4px 28px 8px; }
    .entry { padding: 22px 0; border-bottom: 1px solid var(--gnosia-line); }
    .entry:last-child { border-bottom: 0; }
    .entry-head { display: flex; align-items: center; gap: 9px; margin-bottom: 12px; }
    .pos { font-family: var(--gnosia-serif); font-style: italic; font-size: 1.08rem; color: var(--gnosia-accent); }
    .senses { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
    .sense { border-radius: 12px; transition: background 170ms ease; }
    .sense.selected { background: color-mix(in srgb, var(--gnosia-accent-soft) 56%, transparent); }
    .sense-line { display: flex; gap: 12px; padding: 10px 12px; }
    .sense-number { display: grid; place-items: center; width: 21px; height: 21px; border-radius: 50%; border: 1px solid var(--gnosia-line); font-size: 0.66rem; color: var(--gnosia-muted); flex: none; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .sense.selected .sense-number { background: var(--gnosia-accent); border-color: var(--gnosia-accent); color: #fff; }
    .sense-body { min-width: 0; flex: 1; }
    .gloss { margin: 0; font-size: 0.94rem; line-height: 1.58; }
    .meta-tags { display: flex; gap: 5px; margin-top: 7px; }
    .examples { margin: 8px 0 0; padding-left: 16px; color: var(--gnosia-muted); font-size: 0.83rem; font-style: italic; }
    .examples li { margin: 2px 0; }
    .syn-ant { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 7px; font-size: 0.78rem; color: var(--gnosia-muted); }
    .syn-ant b { color: var(--gnosia-ink-soft); font-weight: 600; }
    .use-sense { margin-top: 9px; border: 1px solid var(--gnosia-line-strong); background: transparent; color: var(--gnosia-accent); border-radius: 7px; padding: 3px 9px; font-size: 0.72rem; font-weight: 600; cursor: pointer; }
    .use-sense:hover { background: var(--gnosia-accent-soft); }
    .selected-label { display: inline-flex; align-items: center; gap: 4px; margin-top: 9px; font-size: 0.69rem; font-weight: 700; color: var(--gnosia-accent); text-transform: uppercase; letter-spacing: 0.06em; }
    .entry-foot { display: flex; flex-wrap: wrap; gap: 5px 14px; margin-top: 12px; font-size: 0.66rem; color: var(--gnosia-muted); }
    .entry-foot a { display: inline-flex; align-items: center; gap: 3px; color: var(--gnosia-accent); text-decoration: none; }
    .why { border-top: 1px solid var(--gnosia-line); padding: 13px 28px; font-size: 0.82rem; color: var(--gnosia-muted); }
    .why summary { cursor: pointer; font-weight: 600; color: var(--gnosia-ink-soft); }
    .why p { margin: 8px 0 0; max-width: 70ch; }
    .why-meta { font-size: 0.72rem; font-family: var(--gnosia-mono); color: var(--gnosia-muted); }
    .card-actions { display: flex; flex-wrap: wrap; gap: 7px; padding: 14px 22px 18px; border-top: 1px solid var(--gnosia-line); background: var(--gnosia-surface-muted); }
    .action { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--gnosia-line-strong); background: var(--gnosia-surface); color: var(--gnosia-ink-soft); border-radius: 9px; padding: 7px 11px; font-size: 0.78rem; font-weight: 600; cursor: pointer; transition: background 150ms ease, transform 150ms ease; }
    .action:hover { background: var(--gnosia-surface-raised); transform: translateY(-1px); }
    .action.primary { background: var(--gnosia-ink); color: var(--gnosia-bg); border-color: transparent; }
    @media (max-width: 700px) {
      .card-head { padding: 20px 18px 16px; flex-direction: column; }
      .source-stack { flex-direction: row; align-items: flex-start; }
      .entries { padding: 4px 18px 8px; }
      .why, .card-actions { padding-left: 18px; padding-right: 18px; }
    }
  `,
})
export class DictionaryCardComponent {
  readonly entries = input.required<DictionaryEntry[]>();
  readonly selection = input<SenseSelection | undefined>(undefined);
  readonly saved = input(false);

  readonly senseSelected = output<{ entryId: string; senseId: string }>();
  readonly save = output<void>();
  readonly copy = output<void>();
  readonly speak = output<void>();
  readonly regenerate = output<void>();

  readonly headword = computed(() => this.entries()[0]?.lemma ?? '');
  readonly pronunciation = computed(() => this.entries().find((entry) => entry.pronunciation)?.pronunciation ?? '');
  readonly sources = computed(() => [...new Set(this.entries().map((entry) => entry.source))]);
  readonly orderedEntries = computed(() => {
    const selectedId = this.selectedSenseId();
    const selectedEntry = this.entries().find((entry) => entry.senses.some((sense) => sense.id === selectedId));
    if (!selectedEntry) return this.entries();
    return [selectedEntry, ...this.entries().filter((entry) => entry.id !== selectedEntry.id)];
  });
  readonly selectedSenseId = computed(() => {
    const selection = this.selection();
    if (selection?.chosenSenseId) return selection.chosenSenseId;
    return this.entries()[0]?.senses[0]?.id ?? '';
  });

  chooseSense(entryId: string, senseId: string): void {
    this.senseSelected.emit({ entryId, senseId });
  }
}
