import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { JsonPipe } from '@angular/common';
import { PipelineStore } from '../../core/services/pipeline-store.service';
import { SettingsService } from '../../core/services/settings.service';
import { SessionStoreService } from '../../core/services/session-store.service';
import { IconComponent } from '../../shared/ui/icon.component';

@Component({
  selector: 'app-debug-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, RouterLink, IconComponent],
  template: `
    <div class="debug-page">
      <header class="page-head">
        <div>
          <p class="gnosia-kicker">Development inspector</p>
          <h1>Pipeline debug</h1>
          <p class="lede">Prompt assembly, retrieved context, raw model output, and validation issues. This route is intended for development.</p>
        </div>
        <a class="action" routerLink="/lookup"><app-icon name="arrow" [size]="15" /> Back to lookup</a>
      </header>

      <div class="panels">
        <section class="panel gnosia-card">
          <h2>Environment</h2>
          <dl>
            <div><dt>Mode</dt><dd>{{ settings.isMockMode() ? 'mock (no network)' : 'cloud' }}</dd></div>
            <div><dt>API key</dt><dd>{{ settings.maskedKey() }}</dd></div>
            <div><dt>Dictionary source</dt><dd>{{ settings.dictionarySource() }}</dd></div>
            <div><dt>Text models</dt><dd class="mono">{{ settings.settings().modelChain.join(', ') }}</dd></div>
            <div><dt>Classifier models</dt><dd class="mono">{{ settings.settings().classifierChain.join(', ') }}</dd></div>
            <div><dt>Embeddings</dt><dd>{{ settings.settings().embeddingsEnabled ? 'enabled' : 'disabled' }}</dd></div>
            <div><dt>Current session</dt><dd class="mono">{{ sessions.sessionId() || 'none' }}</dd></div>
          </dl>
        </section>

        <section class="panel gnosia-card">
          <h2>Pipeline state</h2>
          <dl>
            <div><dt>Status</dt><dd>{{ store.state().status }}</dd></div>
            <div><dt>Stage</dt><dd>{{ store.state().currentStage }}</dd></div>
            <div><dt>Provider</dt><dd>{{ store.state().provider || '—' }}</dd></div>
            <div><dt>Cache</dt><dd>{{ store.state().usedCache ? 'hit' : 'miss' }}</dd></div>
          </dl>
          <div class="timings">
            @for (stage of store.state().stages; track stage.id) {
              <span [class.done]="stage.status === 'done'" [class.failed]="stage.status === 'failed'">{{ stage.label }} · {{ stage.status }} · {{ store.state().timings[stage.id] ?? '—' }}ms</span>
            }
          </div>
        </section>

        @if (prompt(); as prompt) {
          <section class="panel gnosia-card full">
            <h2>Assembled prompt</h2>
            <h3>System</h3>
            <pre>{{ prompt.system }}</pre>
            <h3>User</h3>
            <pre>{{ prompt.user }}</pre>
          </section>
        }

        @if (context(); as ctx) {
          <section class="panel gnosia-card full">
            <h2>Context bundle</h2>
            <div class="context-grid">
              <div><span class="label">Recent turns</span><pre>{{ ctx.recentTurns | json }}</pre></div>
              <div><span class="label">Retrieved lookups</span><pre>{{ ctx.retrievedLookups | json }}</pre></div>
              <div><span class="label">Token estimate</span><p>{{ ctx.tokenEstimate }}</p></div>
            </div>
          </section>
        }

        @if (result(); as res) {
          <section class="panel gnosia-card full">
            <h2>Raw model output</h2>
            <pre>{{ res.debug?.rawModelOutput || 'No model call for this result (dictionary path).' }}</pre>
            <h2>Validation</h2>
            <pre>{{ res.validation | json }}</pre>
          </section>
        }

        <section class="panel gnosia-card full">
          <h2>Last error</h2>
          <pre>{{ store.error() | json }}</pre>
        </section>
      </div>
    </div>
  `,
  styles: `
    .debug-page { max-width: 1200px; margin: 0 auto; padding: clamp(26px, 4vw, 52px) 0; display: flex; flex-direction: column; gap: 18px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .page-head h1 { font-size: clamp(2rem, 3.8vw, 2.8rem); margin: 7px 0 8px; letter-spacing: -0.035em; }
    .lede { color: var(--gnosia-muted); font-size: 0.88rem; margin: 0; max-width: 66ch; }
    .action { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--gnosia-line-strong); border-radius: 9px; padding: 7px 12px; color: var(--gnosia-ink-soft); text-decoration: none; font-size: 0.78rem; font-weight: 600; }
    .panels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: start; }
    .panel { padding: 20px; }
    .panel.full { grid-column: 1 / -1; }
    .panel h2 { font-family: var(--gnosia-sans); font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--gnosia-muted); margin: 16px 0 8px; }
    .panel h2:first-child { margin-top: 0; }
    .panel h3 { font-size: 0.76rem; margin: 12px 0 5px; color: var(--gnosia-ink-soft); }
    dl { margin: 0; display: flex; flex-direction: column; gap: 6px; }
    dl > div { display: flex; justify-content: space-between; gap: 12px; font-size: 0.74rem; }
    dt { color: var(--gnosia-muted); flex: none; }
    dd { margin: 0; text-align: right; color: var(--gnosia-ink-soft); overflow-wrap: anywhere; }
    .mono { font-family: var(--gnosia-mono); font-size: 0.67rem; }
    pre { background: var(--gnosia-surface-muted); border: 1px solid var(--gnosia-line); border-radius: 9px; padding: 12px; font-family: var(--gnosia-mono); font-size: 0.69rem; line-height: 1.55; overflow: auto; max-height: 320px; white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; color: var(--gnosia-ink-soft); }
    .timings { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 12px; }
    .timings span { font-size: 0.64rem; color: var(--gnosia-muted); border: 1px solid var(--gnosia-line); border-radius: 999px; padding: 2px 7px; }
    .timings span.done { color: var(--gnosia-green); }
    .timings span.failed { color: var(--gnosia-red); }
    .context-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .context-grid > div:last-child { grid-column: 1 / -1; }
    .label { font-size: 0.7rem; color: var(--gnosia-muted); font-weight: 600; display: block; margin-bottom: 5px; }
    @media (max-width: 820px) { .panels, .context-grid { grid-template-columns: 1fr; } .page-head { flex-direction: column; align-items: flex-start; } }
  `,
})
export class DebugPageComponent {
  readonly store = inject(PipelineStore);
  readonly settings = inject(SettingsService);
  readonly sessions = inject(SessionStoreService);
  readonly result = computed(() => this.store.result());
  readonly prompt = computed(() => this.store.result()?.prompt ?? this.store.state().result?.prompt);
  readonly context = computed(() => this.store.result()?.debug?.context);
}
