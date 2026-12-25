import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IconComponent } from '../../shared/ui/icon.component';

@Component({
  selector: 'app-about-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="about-page">
      <header class="hero gnosia-card">
        <div class="hero-mark"><app-icon name="book" [size]="34" /></div>
        <div>
          <p class="gnosia-kicker">About the prototype</p>
          <h1>Gnosia</h1>
          <p class="lede">A context-aware dictionary and lookup agent. It reads a word, idiom, slang, jargon, phrase, or paragraph; sources dictionary facts; disambiguates senses; and uses a validated language model only when context requires interpretation.</p>
          <div class="hero-badges">
            <span class="gnosia-badge accent">Angular 22 · standalone + signals</span>
            <span class="gnosia-badge">English only · v0.1 prototype</span>
            <span class="gnosia-badge green">Local-first PWA</span>
          </div>
        </div>
      </header>

      <div class="about-grid">
        <section class="panel gnosia-card">
          <h2><app-icon name="spark" [size]="20" /> How the pipeline works</h2>
          <ol class="pipeline">
            <li><strong>Normalize</strong><span>Unicode NFKC, smart quotes, whitespace, token and sentence detection.</span></li>
            <li><strong>Classify</strong><span>Deterministic heuristic first; OpenRouter fallback only for uncertain inputs.</span></li>
            <li><strong>Dictionary</strong><span>WordNet subset in IndexedDB plus live Wiktionary with provenance and 3-day caching.</span></li>
            <li><strong>Select sense</strong><span>Transformers.js embeddings (WebGPU/WASM), lexical overlap, frequency prior, then manual choice.</span></li>
            <li><strong>Build context</strong><span>Recent turns and retrieved session vectors, trimmed to a token budget with injection-resistant delimiters.</span></li>
            <li><strong>Generate &amp; validate</strong><span>Structured JSON, Zod schema, grounding, citation, repetition, and length checks. One repair, then provider fallback.</span></li>
          </ol>
        </section>

        <section class="panel gnosia-card">
          <h2><app-icon name="book" [size]="20" /> Dictionary sources</h2>
          <div class="source">
            <h3>WordNet 3.0</h3>
            <p>Princeton University. This prototype ships a curated subset of common English lemmas with multi-sense entries, glosses, examples, synonyms, and antonyms. It is loaded into IndexedDB and used offline. The subset is intentionally small: it is a demonstration of the repository boundary, not a complete WordNet distribution.</p>
            <a href="https://wordnet.princeton.edu/" target="_blank" rel="noopener noreferrer">wordnet.princeton.edu</a>
          </div>
          <div class="source">
            <h3>Wiktionary</h3>
            <p>English Wiktionary content is licensed under CC BY-SA 4.0 and served by the Wikimedia REST API. Definitions are fetched lazily, cached locally for 3 days, and shown with source badges. If the API is unavailable, the local source continues to work.</p>
            <a href="https://en.wiktionary.org/" target="_blank" rel="noopener noreferrer">en.wiktionary.org</a>
          </div>
        </section>

        <section class="panel gnosia-card">
          <h2><app-icon name="lock" [size]="20" /> Privacy &amp; security</h2>
          <ul class="plain">
            <li>No analytics, accounts, tracking, or backend in this prototype.</li>
            <li>Dictionary lookups, OCR, embeddings, and saved data stay in your browser unless cloud mode is enabled.</li>
            <li>Cloud text is sent directly to OpenRouter with your browser-stored key, only after consent.</li>
            <li>Model Markdown is sanitized with DOMPurify. Unvalidated model text is never rendered as dictionary fact.</li>
            <li>Keys are stored only in localStorage, masked in the UI, and never logged. A browser-stored key is not suitable for public deployment.</li>
            <li>Production should replace direct browser calls with a server-side proxy.</li>
          </ul>
        </section>

        <section class="panel gnosia-card">
          <h2><app-icon name="info" [size]="20" /> Known limitations</h2>
          <ul class="plain">
            <li>The bundled WordNet subset is curated, not the full lexical database.</li>
            <li>Wiktionary requires network access; compound and lemma coverage varies.</li>
            <li>Embeddings and Whisper download models on first use and may be slow or unavailable on some devices.</li>
            <li>Firefox has limited or no Web Speech support; enable the optional Whisper fallback or type the transcript.</li>
            <li>No follow-up chat by design. Each lookup is a focused, self-contained result.</li>
            <li>Model IDs and OpenRouter behavior depend on the account and provider availability.</li>
          </ul>
        </section>

        <section class="panel gnosia-card wide">
          <h2><app-icon name="settings" [size]="20" /> Technology &amp; licenses</h2>
          <div class="tech-grid">
            <div><strong>Angular 22</strong><span>MIT · standalone components, signals, lazy routes</span></div>
            <div><strong>Angular Material 3</strong><span>MIT · theming and form primitives</span></div>
            <div><strong>Dexie / IndexedDB</strong><span>Apache-2.0 · local persistence</span></div>
            <div><strong>Zod</strong><span>MIT · runtime schema validation</span></div>
            <div><strong>Transformers.js</strong><span>Apache-2.0 · embeddings and optional Whisper</span></div>
            <div><strong>Tesseract.js</strong><span>Apache-2.0 · OCR in a worker</span></div>
            <div><strong>marked + DOMPurify</strong><span>MIT / Apache-2.0 · safe Markdown rendering</span></div>
            <div><strong>WordNet 3.0</strong><span>Princeton WordNet license · dictionary facts</span></div>
            <div><strong>Wiktionary</strong><span>CC BY-SA 4.0 · live definitions</span></div>
          </div>
        </section>
      </div>

      <footer class="about-foot">
        <span>Gnosia · prototype</span>
        <span>No follow-up chat. No analytics. No real API key in source.</span>
      </footer>
    </div>
  `,
  styleUrl: './about-page.component.scss',
})
export class AboutPageComponent {}
