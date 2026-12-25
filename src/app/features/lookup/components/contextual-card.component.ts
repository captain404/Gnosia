import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ContextualResult, ValidationReport } from '../../../core/models';
import { APP_CONFIG } from '../../../core/config/app-config';
import { IconComponent } from '../../../shared/ui/icon.component';
import { MarkdownViewComponent } from '../../../shared/ui/markdown-view.component';

@Component({
  selector: 'app-contextual-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, MarkdownViewComponent],
  template: `
    <article class="context-card gnosia-card">
      <header class="card-head">
        <div class="badges">
          <span class="gnosia-badge accent">Model interpretation</span>
          <span class="gnosia-badge">{{ result().inputType.replace('_', ' ') }}</span>
          @if (usedCache()) { <span class="gnosia-badge gold">Cached · 3-day TTL</span> }
          @if (validation()?.ok === false) {
            <span class="gnosia-badge red">Validation failed</span>
          } @else if (validation()?.issues?.length) {
            <span class="gnosia-badge gold">{{ validation()?.issues?.length }} warning(s)</span>
          } @else {
            <span class="gnosia-badge green">Validated</span>
          }
        </div>
        <h1 class="headword">{{ result().headword }}</h1>
        <p class="summary">{{ result().summary }}</p>
        <div class="meta-row">
          <span class="confidence-label">Confidence {{ (result().confidence * 100).toFixed(0) }}%</span>
          <div class="confidence-track"><span [style.width.%]="result().confidence * 100"></span></div>
          @if (result().register) { <span class="gnosia-badge">{{ result().register }}</span> }
          @if (result().tone) { <span class="gnosia-badge">{{ result().tone }}</span> }
        </div>
      </header>

      <div class="body">
        <section class="section hero-section">
          <span class="gnosia-kicker">Contextual meaning</span>
          <app-markdown-view class="meaning" [content]="result().contextualMeaning" />
        </section>

        @if (result().usageNotes) {
          <section class="section">
            <span class="gnosia-kicker">Usage &amp; register</span>
            <app-markdown-view [content]="result().usageNotes" />
          </section>
        }

        @if (result().examples.length) {
          <section class="section">
            <span class="gnosia-kicker">Examples</span>
            <div class="example-list">
              @for (example of result().examples; track example.text) {
                <blockquote>
                  <p>{{ example.text }}</p>
                  @if (example.explanation) { <footer>{{ example.explanation }}</footer> }
                </blockquote>
              }
            </div>
          </section>
        }

        @if (result().notableTerms.length) {
          <section class="section">
            <span class="gnosia-kicker">Notable terms · click for a focused lookup</span>
            <div class="terms">
              @for (term of result().notableTerms; track term.term) {
                <button type="button" class="term-card" (click)="termSelected.emit(term.term)">
                  <span class="term-name">{{ term.term }}</span>
                  <span class="term-meaning">{{ term.meaning }}</span>
                  @if (term.note) { <span class="term-note">{{ term.note }}</span> }
                </button>
              }
            </div>
          </section>
        }

        @if (result().synonyms.length || result().antonyms.length) {
          <section class="section two-col">
            @if (result().synonyms.length) {
              <div>
                <span class="gnosia-kicker">Synonyms</span>
                <div class="chips">
                  @for (synonym of result().synonyms; track synonym) {
                    <span class="gnosia-badge">{{ synonym }}</span>
                  }
                </div>
              </div>
            }
            @if (result().antonyms.length) {
              <div>
                <span class="gnosia-kicker">Antonyms</span>
                <div class="chips">
                  @for (antonym of result().antonyms; track antonym) {
                    <span class="gnosia-badge">{{ antonym }}</span>
                  }
                </div>
              </div>
            }
          </section>
        }

        @if (result().etymology) {
          <section class="section">
            <span class="gnosia-kicker">Etymology</span>
            <p>{{ result().etymology }}</p>
          </section>
        }

        <section class="section sources">
          <span class="gnosia-kicker">Sources &amp; citations</span>
          @if (result().citations.length) {
            <ul class="citation-list">
              @for (citation of result().citations; track citation.label) {
                <li>
                  @if (citation.url) {
                    <a [href]="citation.url" target="_blank" rel="noopener noreferrer">{{ citation.label }} <app-icon name="external" [size]="13" /></a>
                  } @else {
                    <span>{{ citation.label }}</span>
                  }
                  @if (citation.sourceId) { <code>{{ citation.sourceId }}</code> }
                </li>
              }
            </ul>
          } @else {
            <p class="muted">No citations were provided. Treat this as an interpretation rather than a sourced dictionary fact.</p>
          }
          @if (dictionarySources().length) {
            <p class="muted">Dictionary context: {{ dictionarySources().join(', ') }}.</p>
          }
        </section>

        @if (validation()?.issues?.length) {
          <details class="validation">
            <summary>Validation details</summary>
            <ul>
              @for (issue of validation()?.issues ?? []; track issue.message) {
                <li [class.error]="issue.severity === 'error'">
                  <span class="gnosia-badge" [class.red]="issue.severity === 'error'">{{ issue.code }}</span>
                  {{ issue.message }}
                </li>
              }
            </ul>
          </details>
        }

        <div class="provenance">
          <app-icon name="cloud" [size]="15" />
          <span>{{ provider() }}@if (model()) { · {{ model() }} } · Prompt {{ promptVersion }}</span>
        </div>
      </div>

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
          <app-icon name="refresh" [size]="17" /> Regenerate
        </button>
      </footer>
    </article>
  `,
  styles: `
    .context-card { overflow: hidden; }
    .card-head { padding: 26px 28px 22px; background: linear-gradient(165deg, var(--gnosia-surface-raised), var(--gnosia-surface)); border-bottom: 1px solid var(--gnosia-line); }
    .badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 13px; }
    .headword { font-size: clamp(1.9rem, 3.6vw, 2.7rem); margin: 0; line-height: 1.08; overflow-wrap: anywhere; }
    .summary { font-family: var(--gnosia-serif); font-size: 1.06rem; color: var(--gnosia-ink-soft); margin: 10px 0 0; max-width: 68ch; line-height: 1.55; }
    .meta-row { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; margin-top: 16px; }
    .confidence-label { font-size: 0.7rem; font-weight: 650; color: var(--gnosia-muted); text-transform: uppercase; letter-spacing: 0.07em; }
    .confidence-track { width: 96px; height: 4px; border-radius: 99px; background: var(--gnosia-line); overflow: hidden; }
    .confidence-track span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--gnosia-gold), var(--gnosia-accent)); }
    .body { padding: 8px 28px 18px; }
    .section { padding: 20px 0; border-bottom: 1px solid var(--gnosia-line); }
    .section:last-of-type { border-bottom: 0; }
    .section p { margin: 8px 0 0; max-width: 76ch; }
    .hero-section .meaning { display: block; font-size: 1.02rem; line-height: 1.7; margin-top: 8px; }
    .section app-markdown-view { display: block; margin-top: 8px; max-width: 76ch; }
    .example-list { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
    blockquote { margin: 0; padding: 12px 16px; border-left: 2px solid var(--gnosia-accent); background: var(--gnosia-surface-muted); border-radius: 0 10px 10px 0; }
    blockquote p { margin: 0; font-style: italic; }
    blockquote footer { margin-top: 6px; font-size: 0.78rem; color: var(--gnosia-muted); font-style: normal; }
    .terms { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; margin-top: 10px; }
    .term-card { text-align: left; border: 1px solid var(--gnosia-line); background: var(--gnosia-surface-raised); border-radius: 12px; padding: 11px 13px; cursor: pointer; display: flex; flex-direction: column; gap: 3px; color: var(--gnosia-ink); transition: border-color 160ms ease, transform 160ms ease; }
    .term-card:hover { border-color: var(--gnosia-accent); transform: translateY(-1px); }
    .term-name { font-family: var(--gnosia-serif); font-size: 1.02rem; font-weight: 600; color: var(--gnosia-accent); }
    .term-meaning { font-size: 0.8rem; color: var(--gnosia-ink-soft); line-height: 1.45; }
    .term-note { font-size: 0.68rem; color: var(--gnosia-muted); }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 9px; }
    .sources ul { margin: 9px 0 0; padding-left: 18px; }
    .citation-list li { font-size: 0.83rem; margin: 4px 0; }
    .citation-list a { display: inline-flex; align-items: center; gap: 3px; }
    .citation-list code { font-family: var(--gnosia-mono); font-size: 0.68rem; color: var(--gnosia-muted); margin-left: 6px; }
    .muted { color: var(--gnosia-muted); font-size: 0.82rem; }
    .validation { padding: 12px 0 18px; font-size: 0.8rem; color: var(--gnosia-muted); border-bottom: 1px solid var(--gnosia-line); }
    .validation summary { cursor: pointer; font-weight: 600; color: var(--gnosia-ink-soft); }
    .validation ul { list-style: none; padding: 0; margin: 9px 0 0; display: flex; flex-direction: column; gap: 5px; }
    .validation li { display: flex; align-items: center; gap: 7px; }
    .validation li.error { color: var(--gnosia-red); }
    .provenance { display: flex; align-items: center; gap: 6px; padding-top: 14px; font-size: 0.7rem; color: var(--gnosia-muted); }
    .card-actions { display: flex; flex-wrap: wrap; gap: 7px; padding: 14px 22px 18px; border-top: 1px solid var(--gnosia-line); background: var(--gnosia-surface-muted); }
    .action { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--gnosia-line-strong); background: var(--gnosia-surface); color: var(--gnosia-ink-soft); border-radius: 9px; padding: 7px 11px; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .action:hover { background: var(--gnosia-surface-raised); }
    .action.primary { background: var(--gnosia-ink); color: var(--gnosia-bg); border-color: transparent; }
    @media (max-width: 700px) {
      .card-head, .body { padding-left: 18px; padding-right: 18px; }
      .two-col { grid-template-columns: 1fr; gap: 16px; }
      .card-actions { padding-left: 18px; padding-right: 18px; }
    }
  `,
})
export class ContextualCardComponent {
  readonly result = input.required<ContextualResult>();
  readonly validation = input<ValidationReport | undefined>(undefined);
  readonly provider = input('openrouter');
  readonly model = input<string | undefined>(undefined);
  readonly usedCache = input(false);
  readonly saved = input(false);
  readonly dictionarySources = input<string[]>([]);

  readonly termSelected = output<string>();
  readonly save = output<void>();
  readonly copy = output<void>();
  readonly speak = output<void>();
  readonly regenerate = output<void>();

  protected readonly promptVersion = APP_CONFIG.promptVersion;
}
