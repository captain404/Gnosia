import { Injectable, computed, effect, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { MODEL_CONFIG } from '../config/feature-flags';
import { AppSettings } from '../models';

const STORAGE_KEY = 'gnosia.settings.v1';

const DEFAULTS: AppSettings = {
  apiKey: '',
  cloudEnabled: true,
  consentToCloud: false,
  dictionarySource: 'auto',
  embeddingsEnabled: true,
  modelChain: [...MODEL_CONFIG.textModels],
  classifierChain: [...MODEL_CONFIG.classifierModels],
  featureLocalClassifier: environment.features.localClassifier,
  featureWhisper: environment.features.whisperStt,
  theme: 'system',
  dailyRequestCap: 40,
};

function readStored(): AppSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULTS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULTS,
      ...parsed,
      modelChain: Array.isArray(parsed.modelChain) && parsed.modelChain.length ? parsed.modelChain : [...DEFAULTS.modelChain],
      classifierChain: Array.isArray(parsed.classifierChain) && parsed.classifierChain.length ? parsed.classifierChain : [...DEFAULTS.classifierChain],
      featureLocalClassifier: false,
      featureWhisper: parsed.featureWhisper ?? DEFAULTS.featureWhisper,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly state = signal<AppSettings>(readStored());
  readonly settings = this.state.asReadonly();

  readonly envKey = environment.openRouter.apiKey && environment.openRouter.apiKey !== MODEL_CONFIG.placeholderApiKey
    ? environment.openRouter.apiKey
    : '';

  readonly activeApiKey = computed(() => this.state().apiKey.trim() || this.envKey);
  readonly hasApiKey = computed(() => this.activeApiKey().length > 0);
  readonly isCloudMode = computed(() => this.state().cloudEnabled && this.hasApiKey());
  readonly isMockMode = computed(() => !this.isCloudMode());
  readonly consentGiven = computed(() => this.state().consentToCloud);
  readonly theme = computed(() => this.state().theme);
  readonly dictionarySource = computed(() => this.state().dictionarySource);

  constructor() {
    effect(() => {
      const settings = this.state();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      } catch {
        // Storage may be unavailable in private browsing; the app still works.
      }
      this.applyTheme(settings.theme);
    });
  }

  update(patch: Partial<AppSettings>): void {
    this.state.update((current) => ({ ...current, ...patch }));
  }

  toggleTheme(): void {
    const current = this.state().theme;
    const isDark = typeof document !== 'undefined' && document.documentElement.dataset['theme'] === 'dark';
    this.update({ theme: isDark ? 'light' : 'dark' });
    if (current === 'system' && isDark) this.update({ theme: 'light' });
  }

  grantCloudConsent(): void {
    this.update({ consentToCloud: true });
  }

  reset(): void {
    this.state.set({ ...DEFAULTS, modelChain: [...DEFAULTS.modelChain], classifierChain: [...DEFAULTS.classifierChain] });
  }

  maskedKey(): string {
    const key = this.activeApiKey();
    if (!key) return 'No key configured';
    if (key.length <= 10) return '••••••';
    return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
  }

  private applyTheme(theme: AppSettings['theme']): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const prefersDark = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = theme === 'dark' || (theme === 'system' && prefersDark);
    root.dataset['theme'] = dark ? 'dark' : 'light';
    root.style.colorScheme = dark ? 'dark' : 'light';
  }
}
