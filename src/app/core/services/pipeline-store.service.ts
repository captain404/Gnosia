import { Injectable, computed, signal } from '@angular/core';
import {
  Classification, DictionaryEntry, LookupResult, PipelineError, PipelineState, PipelineStatus,
  SenseSelection, StageId, StageState,
} from '../models';

const STAGE_LABELS: Array<{ id: StageId; label: string }> = [
  { id: 'normalize', label: 'Normalize text' },
  { id: 'classify', label: 'Classify input' },
  { id: 'dictionary', label: 'Dictionary lookup' },
  { id: 'sense', label: 'Select sense' },
  { id: 'context', label: 'Build context' },
  { id: 'generate', label: 'Generate explanation' },
  { id: 'validate', label: 'Validate result' },
  { id: 'render', label: 'Render card' },
];

function initialStages(): StageState[] {
  return STAGE_LABELS.map((stage) => ({ ...stage, status: 'pending' }));
}

const initialState: PipelineState = {
  status: 'idle',
  currentStage: 'normalize',
  stages: initialStages(),
  entries: [],
  timings: {},
  usedCache: false,
};

@Injectable({ providedIn: 'root' })
export class PipelineStore {
  private readonly stateSignal = signal<PipelineState>(initialState);
  readonly state = this.stateSignal.asReadonly();

  readonly isRunning = computed(() => this.stateSignal().status === 'running');
  readonly canCancel = computed(() => this.stateSignal().status === 'running');
  readonly result = computed(() => this.stateSignal().result);
  readonly error = computed(() => this.stateSignal().error);
  readonly entries = computed(() => this.stateSignal().entries);
  readonly selectedSense = computed(() => this.stateSignal().senseSelection);

  start(): void {
    this.stateSignal.set({
      ...initialState,
      status: 'running',
      stages: initialStages(),
      timings: {},
      entries: [],
    });
  }

  setRequest(request: PipelineState['request']): void {
    this.stateSignal.update((state) => ({ ...state, ...(request ? { request } : {}) }));
  }

  setStage(stage: StageId, status: StageState['status'], detail?: string): void {
    this.stateSignal.update((state) => ({
      ...state,
      currentStage: stage,
      statusMessage: detail,
      stages: state.stages.map((item) => item.id === stage ? { ...item, status, ...(detail ? { detail } : {}) } : item),
    }));
  }

  stageStart(stage: StageId, detail?: string): void {
    this.setStage(stage, 'active', detail);
  }

  stageDone(stage: StageId, detail?: string, durationMs?: number): void {
    this.stateSignal.update((state) => ({
      ...state,
      statusMessage: detail,
      timings: durationMs !== undefined ? { ...state.timings, [stage]: durationMs } : state.timings,
      stages: state.stages.map((item) => item.id === stage ? { ...item, status: 'done', ...(detail ? { detail } : {}) } : item),
    }));
  }

  skipStage(stage: StageId, detail = 'Skipped'): void {
    this.setStage(stage, 'skipped', detail);
  }

  setNormalized(normalized: PipelineState['normalized']): void {
    this.stateSignal.update((state) => ({ ...state, ...(normalized ? { normalized } : {}) }));
  }

  setClassification(classification: Classification): void {
    this.stateSignal.update((state) => ({ ...state, classification }));
  }

  setEntries(entries: DictionaryEntry[]): void {
    this.stateSignal.update((state) => ({ ...state, entries }));
  }

  setSenseSelection(senseSelection: SenseSelection): void {
    this.stateSignal.update((state) => ({ ...state, senseSelection }));
  }

  setProvider(provider: string): void {
    this.stateSignal.update((state) => ({ ...state, provider }));
  }

  succeed(result: LookupResult, usedCache: boolean): void {
    this.stateSignal.update((state) => ({
      ...state,
      status: 'success',
      result,
      entries: result.entries,
      ...(result.senseSelection ? { senseSelection: result.senseSelection } : {}),
      usedCache,
      provider: result.provider,
      timings: { ...state.timings, ...result.timings },
      statusMessage: usedCache ? 'Loaded from cache' : 'Complete',
    }));
  }

  fail(error: PipelineError): void {
    this.stateSignal.update((state) => ({
      ...state,
      status: error.code === 'CANCELLED' ? 'cancelled' : 'error',
      error,
      statusMessage: error.message,
    }));
  }

  updateSelection(selection: SenseSelection): void {
    this.stateSignal.update((state) => ({
      ...state,
      senseSelection: selection,
      ...(state.result ? { result: { ...state.result, senseSelection: selection } } : {}),
    }));
  }

  showStored(result: LookupResult): void {
    this.stateSignal.update((state) => ({
      ...state,
      status: 'success',
      result,
      entries: result.entries,
      ...(result.senseSelection ? { senseSelection: result.senseSelection } : {}),
      provider: result.provider,
      usedCache: result.usedCache,
      statusMessage: 'Loaded from session history',
    }));
  }

  reset(): void {
    this.stateSignal.set({ ...initialState, stages: initialStages(), timings: {}, entries: [] });
  }
}
