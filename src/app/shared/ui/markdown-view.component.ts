import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import DOMPurify from 'dompurify';
import { marked } from 'marked';

@Component({
  selector: 'app-markdown-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="markdown" [innerHTML]="sanitized()"></div>`,
  styles: `
    .markdown { line-height: 1.65; overflow-wrap: anywhere; }
    .markdown :where(p) { margin: 0 0 0.75em; }
    .markdown :where(p:last-child) { margin-bottom: 0; }
    .markdown :where(h1, h2, h3) { font-family: var(--gnosia-serif); margin: 1em 0 0.4em; }
    .markdown :where(ul, ol) { padding-left: 1.25em; margin: 0.4em 0 0.8em; }
    .markdown :where(blockquote) { margin: 0.8em 0; padding: 0.2em 0 0.2em 1em; border-left: 2px solid var(--gnosia-accent); color: var(--gnosia-muted); }
    .markdown :where(code) { font-family: var(--gnosia-mono); font-size: 0.88em; background: var(--gnosia-surface-muted); padding: 0.1em 0.35em; border-radius: 5px; }
    .markdown :where(a) { color: var(--gnosia-accent); }
    .markdown :where(strong) { font-weight: 650; }
  `,
})
export class MarkdownViewComponent {
  readonly content = input.required<string>();
  private readonly sanitizer = inject(DomSanitizer);

  readonly sanitized = computed<SafeHtml>(() => {
    const html = marked.parse(this.content(), { async: false, gfm: true, breaks: true });
    const clean = DOMPurify.sanitize(html, {
      ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
      ADD_ATTR: ['target'],
    });
    return this.sanitizer.bypassSecurityTrustHtml(clean);
  });
}
