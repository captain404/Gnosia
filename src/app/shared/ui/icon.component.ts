import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const PATHS: Record<string, string> = {
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Zm10 3-5.2-5.2',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Zm0 13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 11h6',
  settings: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-3.5c0-.5 0-1-.1-1.5l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2.5-1.5L14.7 3h-5.4l-.4 2.6a8 8 0 0 0-2.5 1.5l-2.3-1-2 3.4 2 1.5a8 8 0 0 0 0 3l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 2.5 1.5l.4 2.6h5.4l.4-2.6a8 8 0 0 0 2.5-1.5l2.3 1 2-3.4-2-1.5c.1-.5.1-1 .1-1.5Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v.01M12 11v6',
  history: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  plus: 'M12 5v14M5 12h14',
  image: 'M4 5h16v14H4V5Zm0 10 4.5-4.5L13 15l2.5-2.5L20 17M15.5 9.5h.01',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7',
  stop: 'M7 7h10v10H7z',
  close: 'm6 6 12 12M18 6 6 18',
  copy: 'M9 9h10v11H9V9Zm-4 6H4V4h11v1',
  save: 'M6 4h12v17l-6-4-6 4V4Z',
  trash: 'M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  spark: 'm12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3ZM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z',
  sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M18.4 5.6l1.4-1.4M4.2 19.8l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z',
  refresh: 'M20 6v5h-5M4 18v-5h5M6.1 9a7 7 0 0 1 11.5-2.3L20 11M4 13l2.4 4.3A7 7 0 0 0 18 15',
  export: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  check: 'm5 12 4.5 4.5L19 7',
  cloud: 'M7 18h10a4 4 0 0 0 .7-7.9A6 6 0 0 0 6.2 9.5 4.3 4.3 0 0 0 7 18Z',
  lock: 'M6 11h12v10H6V11Zm2 0V8a4 4 0 0 1 8 0v3',
  chevron: 'm9 6 6 6-6 6',
  library: 'M4 19V6a2 2 0 0 1 2-2h2v15H6a2 2 0 0 1-2-2Zm6 0V4h3v15h-3Zm5 0V7h3v12h-3Z',
};

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg class="gnosia-icon" [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="path()" /></svg>`,
  styles: ':host { display: inline-flex; line-height: 0; }',
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(20);
  readonly path = computed(() => PATHS[this.name()] ?? PATHS['info']);
}
