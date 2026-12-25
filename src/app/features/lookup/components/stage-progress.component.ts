import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { StageState } from '../../../core/models';
import { IconComponent } from '../../../shared/ui/icon.component';

@Component({
  selector: 'app-stage-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="stages" role="status" aria-live="polite">
      @for (stage of stages(); track stage.id; let last = $last) {
        <div class="stage" [class]="stage.status">
          <div class="marker">
            @if (stage.status === 'done') {
              <app-icon name="check" [size]="13" />
            } @else if (stage.status === 'active') {
              <span class="pulse"></span>
            } @else if (stage.status === 'failed') {
              <app-icon name="close" [size]="13" />
            } @else {
              <span class="dot"></span>
            }
          </div>
          @if (!last) { <span class="connector"></span> }
          <div class="copy">
            <span class="label">{{ stage.label }}</span>
            @if (stage.detail) { <span class="detail">{{ stage.detail }}</span> }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .stages { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 0; padding: 16px 17px 12px; }
    .stage { position: relative; display: flex; flex-direction: column; gap: 8px; padding-right: 10px; min-width: 0; }
    .marker { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; border: 1.5px solid var(--gnosia-line-strong); background: var(--gnosia-surface); color: var(--gnosia-muted); flex: none; z-index: 1; }
    .stage.done .marker { background: color-mix(in srgb, var(--gnosia-green) 16%, var(--gnosia-surface)); border-color: transparent; color: var(--gnosia-green); }
    .stage.active .marker { border-color: var(--gnosia-accent); }
    .stage.failed .marker { background: color-mix(in srgb, var(--gnosia-red) 16%, var(--gnosia-surface)); border-color: transparent; color: var(--gnosia-red); }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--gnosia-line-strong); }
    .pulse { width: 8px; height: 8px; border-radius: 50%; background: var(--gnosia-accent); animation: pulse 1.3s ease-in-out infinite; }
    .connector { position: absolute; top: 10px; left: 20px; right: 0; height: 1.5px; background: var(--gnosia-line); }
    .stage.done .connector { background: color-mix(in srgb, var(--gnosia-green) 50%, var(--gnosia-line)); }
    .copy { display: flex; flex-direction: column; min-width: 0; }
    .label { font-size: 0.7rem; font-weight: 600; color: var(--gnosia-muted); }
    .stage.done .label, .stage.active .label { color: var(--gnosia-ink); }
    .detail { font-size: 0.62rem; color: var(--gnosia-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; }
    @keyframes pulse { 0%, 100% { transform: scale(0.8); opacity: 0.6; } 50% { transform: scale(1.15); opacity: 1; } }
    @media (max-width: 700px) {
      .stages { grid-template-columns: 1fr; gap: 7px; }
      .stage { flex-direction: row; align-items: center; gap: 9px; }
      .connector { display: none; }
      .detail { margin-left: auto; max-width: 45%; }
    }
  `,
})
export class StageProgressComponent {
  readonly stages = input.required<StageState[]>();
}
