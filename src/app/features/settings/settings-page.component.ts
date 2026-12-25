import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DictionarySourceSetting } from '../../core/models';
import { MODEL_CONFIG } from '../../core/config/model-config';
import { clearAllData, clearCacheOnly, estimateStorage } from '../../core/db/database-lifecycle';
import { SessionStoreService } from '../../core/services/session-store.service';
import { SettingsService } from '../../core/services/settings.service';
import { IconComponent } from '../../shared/ui/icon.component';

@Component({
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatSlideToggleModule, IconComponent,
  ],
  template: `
    <div class="settings-page">
      <header class="page-head">
        <div>
          <p class="gnosia-kicker">Settings</p>
          <h1>Make it yours.</h1>
          <p class="lede">Keys, providers, dictionary sources, and local data. Everything here is stored in this browser.</p>
        </div>
        <span class="gnosia-badge" [class.gold]="settings.isMockMode()" [class.green]="!settings.isMockMode()">
          {{ settings.isMockMode() ? 'Running in mock mode' : 'Cloud calls enabled' }}
        </span>
      </header>

      <div class="settings-grid">
        <section class="panel gnosia-card">
          <div class="panel-head">
            <app-icon name="lock" [size]="20" />
            <div><h2>OpenRouter access</h2><p>Used for contextual explanations, uncertain classification, and sense picking.</p></div>
          </div>

          <div class="warning">
            <app-icon name="info" [size]="17" />
            <p>A key stored in the browser is visible to anyone with access to this browser profile. Use a restricted development key only. Never commit a real key. Production should use a backend proxy.</p>
          </div>

          <label class="field-label" for="api-key">API key</label>
          <div class="key-row">
            <input
              id="api-key"
              class="text-input mono"
              [type]="showKey() ? 'text' : 'password'"
              [value]="keyDraft()"
              (input)="keyDraft.set($any($event.target).value)"
              placeholder="sk-or-v1-…"
              autocomplete="off"
              spellcheck="false"
            />
            <button type="button" mat-stroked-button (click)="showKey.set(!showKey())">{{ showKey() ? 'Hide' : 'Show' }}</button>
          </div>
          <p class="hint">Active key: <strong>{{ settings.maskedKey() }}</strong> {{ settings.hasApiKey() ? '' : '— mock mode will be used.' }}</p>
          <div class="button-row">
            <button type="button" mat-flat-button (click)="saveKey()">Save key</button>
            <button type="button" mat-stroked-button (click)="removeKey()">Remove browser key</button>
          </div>

          <div class="toggle-row">
            <div><strong>Cloud mode</strong><span>When off, the app uses deterministic mock results and never calls OpenRouter.</span></div>
            <mat-slide-toggle [checked]="settings.settings().cloudEnabled" (change)="settings.update({ cloudEnabled: $event.checked })" />
          </div>
          <div class="toggle-row">
            <div><strong>Cloud consent</strong><span>{{ settings.consentGiven() ? 'Granted for this browser.' : 'Required before the first cloud request.' }}</span></div>
            @if (settings.consentGiven()) {
              <button type="button" mat-stroked-button (click)="settings.update({ consentToCloud: false })">Revoke</button>
            } @else {
              <button type="button" mat-stroked-button (click)="settings.grantCloudConsent()">Grant</button>
            }
          </div>
        </section>

        <section class="panel gnosia-card">
          <div class="panel-head">
            <app-icon name="book" [size]="20" />
            <div><h2>Dictionary sources</h2><p>WordNet is bundled and local. Wiktionary is fetched live and cached for 3 days.</p></div>
          </div>
          <mat-form-field appearance="outline">
            <mat-label>Source preference</mat-label>
            <mat-select [value]="settings.settings().dictionarySource" (valueChange)="setSource($event)">
              <mat-option value="auto">Auto — WordNet first, then Wiktionary</mat-option>
              <mat-option value="wordnet">WordNet only (offline)</mat-option>
              <mat-option value="wiktionary">Wiktionary only</mat-option>
              <mat-option value="both">Both — merged with source badges</mat-option>
            </mat-select>
          </mat-form-field>
          <p class="hint">Auto avoids unnecessary network calls: a local WordNet hit is enough. “Both” shows provenance from each source side by side.</p>
          <div class="source-legend">
            <span><b>WordNet 3.0</b> curated prototype subset · 40+ common lemmas</span>
            <span><b>Wiktionary</b> CC BY-SA 4.0 · live English API</span>
          </div>
        </section>

        <section class="panel gnosia-card">
          <div class="panel-head">
            <app-icon name="spark" [size]="20" />
            <div><h2>Models &amp; embeddings</h2><p>Model IDs are configurable. The provider chain is tried in order.</p></div>
          </div>
          <label class="field-label" for="text-models">Explanation model chain</label>
          <textarea id="text-models" class="text-input mono" rows="4" [value]="textModelsDraft()" (input)="textModelsDraft.set($any($event.target).value)"></textarea>
          <label class="field-label" for="classifier-models">Classifier / sense-picker chain</label>
          <textarea id="classifier-models" class="text-input mono" rows="3" [value]="classifierModelsDraft()" (input)="classifierModelsDraft.set($any($event.target).value)"></textarea>
          <div class="button-row">
            <button type="button" mat-flat-button (click)="saveModels()">Save model chains</button>
            <button type="button" mat-stroked-button (click)="resetModels()">Restore defaults</button>
          </div>
          <div class="toggle-row">
            <div><strong>Embedding sense selection</strong><span>Transformers.js all-MiniLM-L6-v2 in a worker. Falls back to lexical overlap and frequency order.</span></div>
            <mat-slide-toggle [checked]="settings.settings().embeddingsEnabled" (change)="settings.update({ embeddingsEnabled: $event.checked })" />
          </div>
          <p class="hint">Embedding progress is shown in the lookup inspector. The model downloads lazily, only when a multi-sense word needs disambiguation.</p>
        </section>

        <section class="panel gnosia-card">
          <div class="panel-head">
            <app-icon name="settings" [size]="20" />
            <div><h2>Optional local models</h2><p>Experimental features. Not required for the core pipeline.</p></div>
          </div>
          <div class="toggle-row">
            <div><strong>Local Whisper fallback</strong><span>Transformers.js whisper-tiny.en for Firefox or browsers without Web Speech. Large first-use download.</span></div>
            <mat-slide-toggle [checked]="settings.settings().featureWhisper" (change)="settings.update({ featureWhisper: $event.checked })" />
          </div>
          <div class="toggle-row disabled">
            <div><strong>Local classifier</strong><span>Not bundled in this prototype build. The deterministic heuristic classifier and OpenRouter fallback are active instead.</span></div>
            <mat-slide-toggle [checked]="false" disabled />
          </div>
          <div class="toggle-row">
            <div><strong>Appearance</strong><span>Warm parchment light theme or ink-dark theme.</span></div>
            <mat-select class="theme-select" [value]="settings.settings().theme" (valueChange)="settings.update({ theme: $event })">
              <mat-option value="system">System</mat-option>
              <mat-option value="light">Light</mat-option>
              <mat-option value="dark">Dark</mat-option>
            </mat-select>
          </div>
        </section>

        <section class="panel gnosia-card wide">
          <div class="panel-head">
            <app-icon name="history" [size]="20" />
            <div><h2>Data &amp; retention</h2><p>Local-first storage via IndexedDB. No analytics or accounts.</p></div>
          </div>
          <div class="retention-cards">
            <div><span class="gnosia-badge gold">3 days</span><strong>Result cache</strong><p>Cached contextual results expire after 3 days and require no new model call while fresh.</p></div>
            <div><span class="gnosia-badge gold">3 days</span><strong>Session history</strong><p>Unsaved lookups and memory vectors are pruned automatically. Saved library entries persist.</p></div>
            <div><span class="gnosia-badge green">Until deleted</span><strong>Saved library</strong><p>Saved entries remain in IndexedDB until you delete them or clear all data.</p></div>
          </div>
          <div class="storage-bar">
            <div class="storage-copy">
              <span>Browser storage</span>
              <span>{{ storageLabel() }}</span>
            </div>
            <div class="track"><span [style.width.%]="storagePercent()"></span></div>
          </div>
          <div class="danger-actions">
            <button type="button" mat-stroked-button (click)="clearCache()">Clear cache only</button>
            <button type="button" mat-stroked-button (click)="clearSession()">Clear current session</button>
            <button type="button" mat-stroked-button (click)="clearHistory()">Clear all history</button>
            <button type="button" mat-flat-button class="danger" (click)="clearEverything()">Clear all app data</button>
          </div>
          <p class="hint">The OpenRouter key is stored in localStorage. Sessions, saved entries, dictionary cache, and vectors live in IndexedDB.</p>
        </section>
      </div>
    </div>
  `,
  styleUrl: './settings-page.component.scss',
})
export class SettingsPageComponent {
  readonly settings = inject(SettingsService);
  private readonly sessions = inject(SessionStoreService);
  private readonly snackbar = inject(MatSnackBar);
  private readonly router = inject(Router);

  readonly keyDraft = signal(this.settings.settings().apiKey);
  readonly showKey = signal(false);
  readonly textModelsDraft = signal(this.settings.settings().modelChain.join('\n'));
  readonly classifierModelsDraft = signal(this.settings.settings().classifierChain.join('\n'));
  readonly storageUsage = signal(0);
  readonly storageQuota = signal(0);

  readonly storagePercent = computed(() => this.storageQuota() > 0 ? Math.min(100, (this.storageUsage() / this.storageQuota()) * 100) : 0);
  readonly storageLabel = computed(() => {
    if (!this.storageQuota()) return 'estimate unavailable';
    return `${this.formatBytes(this.storageUsage())} of ${this.formatBytes(this.storageQuota())}`;
  });

  constructor() {
    void estimateStorage().then((estimate) => {
      if (!estimate) return;
      this.storageUsage.set(estimate.usage);
      this.storageQuota.set(estimate.quota);
    });
  }

  saveKey(): void {
    this.settings.update({ apiKey: this.keyDraft().trim() });
    this.snackbar.open(this.keyDraft().trim() ? 'Key saved in this browser' : 'Browser key cleared', 'Dismiss', { duration: 2200 });
  }

  removeKey(): void {
    this.keyDraft.set('');
    this.settings.update({ apiKey: '', cloudEnabled: false });
    this.snackbar.open('Browser key removed; mock mode enabled', 'Dismiss', { duration: 2400 });
  }

  setSource(source: DictionarySourceSetting): void {
    this.settings.update({ dictionarySource: source });
  }

  saveModels(): void {
    const textModels = this.parseModels(this.textModelsDraft());
    const classifierModels = this.parseModels(this.classifierModelsDraft());
    if (textModels.length === 0 || classifierModels.length === 0) {
      this.snackbar.open('Each model chain needs at least one model ID', 'Dismiss', { duration: 2600 });
      return;
    }
    this.settings.update({ modelChain: textModels, classifierChain: classifierModels });
    this.snackbar.open('Model chains saved', 'Dismiss', { duration: 1800 });
  }

  resetModels(): void {
    this.settings.update({
      modelChain: [...MODEL_CONFIG.textModels],
      classifierChain: [...MODEL_CONFIG.classifierModels],
    });
    this.textModelsDraft.set(this.settings.settings().modelChain.join('\n'));
    this.classifierModelsDraft.set(this.settings.settings().classifierChain.join('\n'));
  }

  async clearCache(): Promise<void> {
    await clearCacheOnly();
    this.snackbar.open('Result, Wiktionary, and embedding caches cleared', 'Dismiss', { duration: 2200 });
  }

  async clearSession(): Promise<void> {
    if (!confirm('Clear the current session history and its vectors? Saved library entries are kept.')) return;
    await this.sessions.clearCurrentSession();
    this.snackbar.open('Current session cleared', 'Dismiss', { duration: 2000 });
  }

  async clearHistory(): Promise<void> {
    if (!confirm('Clear all session history and vectors? Saved library entries are kept.')) return;
    await this.sessions.clearAllHistory();
    this.snackbar.open('All session history cleared', 'Dismiss', { duration: 2000 });
  }

  async clearEverything(): Promise<void> {
    if (!confirm('Delete ALL app data, including saved library entries, sessions, cache, and settings?')) return;
    await clearAllData();
    try {
      localStorage.removeItem('gnosia.settings.v1');
    } catch {
      // Ignore storage failures.
    }
    this.settings.reset();
    await this.sessions.clearAllHistory();
    this.snackbar.open('All app data cleared', 'Dismiss', { duration: 2400 });
    void this.router.navigate(['/lookup']);
  }

  private parseModels(value: string): string[] {
    return [...new Set(value.split(/[\n,]+/).map((model) => model.trim()).filter(Boolean))];
  }

  private formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
