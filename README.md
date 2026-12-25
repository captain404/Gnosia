# Gnosia

A context-aware dictionary and lookup agent for **words, idioms, slang, jargon, phrases, and paragraphs**, built as a local-first Angular PWA.

It accepts text, images (OCR), or audio (speech-to-text), normalizes and classifies the input, sources dictionary facts from WordNet and Wiktionary, disambiguates word senses with local embeddings, and calls a validated OpenRouter model chain only when the input needs contextual interpretation. Without an API key, it runs in a deterministic mock mode that still supports dictionary lookups.

> **Status:** prototype. See [What it is not](#what-it-is-not) and [Known limitations](#known-limitations) before deploying or relying on it.

## Contents

- [What it is](#what-it-is)
- [What it is not](#what-it-is-not)
- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Data, privacy, and security](#data-privacy-and-security)
- [Testing and verification](#testing-and-verification)
- [Known limitations](#known-limitations)
- [Design decisions](#design-decisions)
- [Further reading](#further-reading)
- [License and attribution](#license-and-attribution)

## What it is

- **A context-aware lookup tool.** It handles single words, multi-sense words, idioms, slang, jargon, short phrases, and whole paragraphs. It distinguishes dictionary facts from model interpretations.
- **A browser-first PWA.** Everything runs in the browser: UI, persistence, OCR, embeddings, and optional local speech transcription. It installs as a PWA and caches the app shell offline.
- **Two-path by design.**
  - **Fast dictionary path:** a single word with a dictionary entry is resolved from dictionary data and rendered directly, with no LLM call.
  - **Contextual path:** idioms, phrases, paragraphs, and uncertain inputs are interpreted by an LLM using session context, then validated before rendering.
- **Local-first.** Sessions, saved entries, vectors, caches, and settings live in IndexedDB and `localStorage`. There is no backend, account, analytics, or tracking.
- **Demoable without credentials.** Mock mode produces deterministic results with simulated stage delays and makes no LLM network calls.

## What it is not

- **Not a production service.** There is no backend proxy, authentication, rate limiting, or multi-user support. Direct browser calls to OpenRouter are development-only.
- **Not a complete dictionary.** The bundled WordNet data is a curated subset (40 lemmas / 52 entries) meant to demonstrate the repository boundary. Live Wiktionary lookups add coverage but depend on network access and the public API.
- **Not a chatbot.** There is no follow-up chat or conversational memory by design. Each result is a self-contained card; notable terms in a paragraph launch fresh focused lookups.
- **Not a native app.** It is a web PWA, not an iOS, Android, or desktop package.
- **Not multilingual.** The UI and dictionary content are English-first.
- **Not a production-hardened LLM client.** A key stored in the browser is visible to anyone with access to that browser profile, and model output is only as reliable as the provider and validation rules.
- **Not a hosted or synced product.** No accounts, cloud sync, or multi-device sync.
- **Not a general web search or corpus search engine.** It looks up language, not arbitrary documents.

## Features

### Input and lookup

- Text composer with sample prompts, `Ctrl/Cmd+Enter` submit, cancellation, and a 12,000-character limit.
- Image input via drag/drop, file picker, or mobile camera capture; OCR with Tesseract.js, progress, cancellation, and an editable extracted-text review step.
- Audio input via `MediaRecorder` and the Web Speech API, with an optional local Transformers.js Whisper fallback (`whisper-tiny.en`) behind a Settings toggle, plus an editable transcript.
- Normalization (Unicode NFKC, smart punctuation, whitespace, token/sentence detection, English fallback).
- Deterministic heuristic classifier for `single_word`, `idiom`, `slang`, `jargon`, `phrase`, and `paragraph`, with an optional OpenRouter classifier fallback for uncertain inputs.
- Dictionary sources: bundled WordNet 3.0 subset in IndexedDB and live English Wiktionary via the Wikimedia REST API, with provenance, source badges, attribution, caching, and graceful remote failure.
- Source preference: **Auto** (WordNet first, Wiktionary on a miss), **WordNet only**, **Wiktionary only**, or **Both** (merged with badges).
- Sense selection for multi-sense words: local embeddings (`Xenova/all-MiniLM-L6-v2` in a Web Worker with WebGPU when available, otherwise WASM), lexical overlap, frequency prior, optional OpenRouter sense picking, and manual sense selection in the card.
- Context builder with recent session turns, retrieved past lookups from a session vector store, a token budget, prompt-injection instructions, and delimited untrusted input.
- OpenRouter text generation with a configurable model fallback chain, one repair attempt, structured JSON schema output, and safe failure handling.
- Zod validation plus grounding, citation, repetition, length, and confidence checks.

### Interface and data

- App shell with desktop sidebar/history and mobile bottom navigation; parchment light theme and ink dark theme using Angular Material 3 plus custom styling.
- Lazy-loaded `/lookup`, `/library`, `/settings`, `/about`, and `/debug` routes.
- Dictionary card and contextual card with sources, confidence, validation status, examples, notable terms, citations, and "why this sense?".
- Result actions: save, copy as Markdown, speak, regenerate.
- Saved library with search/filter, Markdown/JSON export, and deletion. Export only; import is not implemented.
- Session history, session reopen, recent turns, session vector retrieval (cosine similarity with lexical fallback), and 3-day retention pruning.
- Result cache with a 3-day TTL and a cached badge. The cache key covers normalized text, label, selected sense, provider, model, context IDs, and prompt version.
- Settings for masked API key, cloud/mock mode, consent, model chains, dictionary source, embeddings toggle, optional Whisper toggle, theme, retention explanation, and data clearing.
- PWA manifest, custom icons, Angular service worker (production builds), and offline app-shell caching.

## How it works

```text
Text / Image (OCR) / Audio (STT)
              │
              ▼
        Normalize text
              │
              ▼
 Classify: single_word | idiom | slang | jargon | phrase | paragraph
              │
              ├── single_word / short dictionary candidate
              │        │
              │        ▼
              │   Dictionary lookup (WordNet local, Wiktionary live)
              │        │
              │        ▼
              │   Multiple senses? ──no──► Render dictionary card directly
              │        │yes
              │        ▼
              │   Embedding sense selection (WebGPU → WASM → lexical → prior → OpenRouter → manual)
              │        │
              │        ▼
              │   Render dictionary card directly (no generation model)
              │
              └── idiom / slang / jargon / phrase / paragraph / low confidence
                       │
                       ▼
                 Build context (recent turns + retrieved lookups, token budget)
                       │
                       ▼
                 Generate with OpenRouter model chain (or deterministic mock)
                       │
                       ▼
                 Validate (schema, grounding, citations, repetition, length, confidence)
                       │
                 fail ─► one repair attempt ─► next model in chain
                       │
                 pass ─► Render contextual card
```

1. **Normalize.** Unicode NFKC, smart punctuation, whitespace, tokens, sentence count, and an English fallback language.
2. **Classify.** The heuristic classifier runs first and is deterministic. The cloud classifier is only consulted for uncertain inputs when cloud mode and consent are active; if it fails, the heuristic result is kept.
3. **Lookup dictionary data.** Single words and short candidates are checked against the bundled WordNet subset and/or live Wiktionary. Auto mode avoids remote calls when a local hit exists. In mock mode, Wiktionary is only queried when explicitly selected as a dictionary source.
4. **Select a sense.** Only for single-word dictionary lookups with multiple senses. If there is no surrounding context, the most frequent sense is shown and all senses remain selectable. Otherwise the selector tries embeddings, lexical overlap, frequency prior, and (when allowed) OpenRouter, with manual selection as the final override.
5. **Short-circuit dictionary facts.** A single-word input with a dictionary entry renders directly from dictionary data; it never calls a text-generation model.
6. **Build context.** For the contextual path, the context builder includes recent turns, retrieved related lookups, dictionary entries, classification, and task instructions within a token budget (6,000 input / 1,200 output estimate, 6 recent turns, 5 retrieved lookups). Input is wrapped in delimiters and the prompt explicitly tells the model to treat it as data.
7. **Generate.** The OpenRouter provider tries configured models in order using JSON-schema structured output, with a fallback request if the provider rejects `response_format`. Mock mode uses a deterministic local provider with simulated delays and no network calls.
8. **Validate.** Responses are parsed as JSON and checked with Zod plus grounding rules (headword appears in input, paragraph notable terms appear verbatim, citations reference provided sources), repetition checks, length bounds, and confidence warnings. Failed validation triggers one repair attempt (rotating the model chain when multiple models are configured). After that, the lookup fails safely with a recovery action.
9. **Render and store.** Results are cached for 3 days, recorded in session history, and optionally saved to the library.

The original design pipeline diagram is in [`docs/pipeline-diagram.png`](docs/pipeline-diagram.png). It shows the desktop/local-first concept (native OCR, whisper.cpp, SQLite, a local open-model classifier with GBNF grammar). The web prototype adapts those stages to browser-capable equivalents:

| Original concept | Browser prototype |
| --- | --- |
| ML Kit / Windows.Media.Ocr | Tesseract.js OCR |
| Native speech / whisper.cpp | Web Speech API + optional Transformers.js Whisper worker |
| WordNet/Wiktionary in SQLite | IndexedDB via Dexie; repository interfaces allow another backend later |
| Local open-model classifier + GBNF grammar | Deterministic heuristic classifier + optional OpenRouter classifier; local classifier flag is disabled and not bundled |
| Local embeddings + WebGPU | Transformers.js `all-MiniLM-L6-v2` in a Web Worker with WebGPU → WASM fallback |
| Vector database | IndexedDB vector table with cosine similarity and lexical fallback |

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Angular 22, standalone components, signals, lazy routes, strict TypeScript |
| UI | Angular Material 3 + custom SCSS, light/dark themes |
| Language | TypeScript ~6.0, SCSS |
| Persistence | Dexie 4 / IndexedDB; `localStorage` for settings |
| Embeddings | `@huggingface/transformers` 4 (`Xenova/all-MiniLM-L6-v2`, 384 dimensions) in a Web Worker |
| OCR | Tesseract.js 7 (`eng`) |
| Speech | Web Speech API + MediaRecorder; optional Transformers.js `Xenova/whisper-tiny.en` worker |
| LLM provider | OpenRouter REST API via `fetch` with JSON-schema output |
| Validation | Zod 4 |
| Markdown | `marked` + `DOMPurify` |
| PWA | Angular service worker + web app manifest |
| Tests | Vitest 4 with jsdom via `@angular/build:unit-test` |
| Formatting | Prettier (config present; no npm script) |

## Project structure

```text
.
├── src/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config/          app, model, and feature-flag configuration
│   │   │   ├── data/            curated WordNet seed and sample idioms
│   │   │   ├── db/              Dexie schema, initialization, retention, clearing
│   │   │   ├── models/          shared TypeScript contracts
│   │   │   ├── providers/       swappable adapters:
│   │   │   │                    classifier, dictionary, embeddings, llm,
│   │   │   │                    ocr, stt, cache, vector-store
│   │   │   ├── services/        normalizer, classifier, sense selector,
│   │   │   │                    context builder, pipeline orchestrator/store,
│   │   │   │                    session store, settings
│   │   │   ├── validation/      Zod schemas, JSON schemas, validators
│   │   │   └── workers/         embedding and Whisper web workers
│   │   ├── features/            lookup, library, settings, about, debug
│   │   ├── shared/              icons, Markdown view, Markdown export
│   │   ├── app.config.ts        router, animations, service worker, initializers
│   │   ├── app.routes.ts        lazy route table
│   │   └── app.ts / .html/.scss app shell
│   ├── environments/
│   │   ├── environment.example.ts   committed template (placeholder key)
│   │   └── environment.ts           local copy, gitignored
│   ├── index.html
│   ├── main.ts
│   ├── styles.scss
│   └── types/                   Web Speech typings
├── public/                      favicon, PWA icons, manifest
├── docs/pipeline-diagram.png    original design pipeline diagram
├── scripts/ensure-environment.mjs
├── IMPLEMENTATION_PLAN.md       original design and implementation plan
├── angular.json
├── ngsw-config.json
├── package.json
└── tsconfig*.json
```

Key architectural boundaries:

- **Providers** implement small interfaces (`DictionaryRepository`, `TextGenerationProvider`, `EmbeddingProvider`, etc.), so a backend proxy or different dictionary/LLM backend can replace the browser adapters.
- **PipelineOrchestratorService** owns the stage sequence, cancellation, caching, repair loop, and error mapping; **PipelineStore** exposes observable stage state to the UI.
- **Validation** is independent of providers and operates on parsed JSON plus a grounding context.
- **Storage lifecycle** is centralized in `database-lifecycle.ts` (seed, prune, clear cache, clear all).

## Getting started

### Prerequisites

- Node.js `^22.22.3`, `^24.15.0`, or `>=26.0.0` (required by Angular CLI 22; tested with Node 24.20.0).
- npm (project declares `npm@12.0.2` via `packageManager`).
- A modern browser with IndexedDB, Web Workers, and ES modules. WebGPU is optional and falls back to WASM.

### Install and run

```bash
npm install
npm start          # http://localhost:4200
```

`npm install` runs `scripts/ensure-environment.mjs`, which copies `src/environments/environment.example.ts` to `src/environments/environment.ts` **only if the local file is missing**. The local file is gitignored and contains no real secret by default.

### Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Angular dev server at `http://localhost:4200` |
| `npm run build` | Production build in `dist/gnosia/browser` |
| `npm run watch` | Development build in watch mode |
| `npm test` | Vitest unit tests |
| `npm run test:ci` | Unit tests once, without watch mode |
| `npm run typecheck` | Strict TypeScript check (`tsconfig.app.json`) |

To preview the production build, serve `dist/gnosia/browser` with any static server over `localhost` or HTTPS so the service worker can register.

## Configuration

### OpenRouter and mock mode

1. Start the app and open **Settings → OpenRouter access**.
2. Paste a development key. It is stored in `localStorage` for this browser profile, masked in the UI, and not logged. A browser-stored key is visible to anyone with access to that profile.
3. Cloud mode is enabled by default and becomes active when a key is present. Contextual lookups require explicit consent before the first request.
4. Model chains are editable in Settings. Defaults in `environment.example.ts` (placeholders/configurable IDs that may need changing for your OpenRouter account):
   - Text: `deepseek/deepseek-chat-v3-0324`, `qwen/qwen3-30b-a3b-instruct-2507`, `openai/gpt-4o-mini`, `openrouter/auto`
   - Classifier/sense picker: `qwen/qwen3-30b-a3b-instruct-2507`, `openai/gpt-4o-mini`

Alternatively, you can set a key in your local, gitignored `src/environments/environment.ts`, but **never commit a real key**. The committed `environment.example.ts` contains only `YOUR_OPENROUTER_API_KEY`.

**No key, or cloud mode off → mock mode.** Mock mode returns deterministic demo results with simulated delays and makes no LLM network calls. Explicit Wiktionary/Both dictionary lookups may still make dictionary requests in mock mode; contextual LLM calls do not occur.

**Direct browser calls are development-only.** Replace the OpenRouter client with a server-side proxy before any public deployment.

### Feature flags

Feature flags live under `features` in `src/environments/environment.example.ts`:

| Flag | Default | Notes |
| --- | --- | --- |
| `localClassifier` | `false` | Reserved; the local classifier is not bundled in this prototype |
| `whisperStt` | `false` | Default for the optional local Whisper fallback toggle in Settings |
| `webgpuEmbeddings` | `true` | Config placeholder; runtime WebGPU detection selects WebGPU or WASM in the worker |
| `remoteDictionaryFallback` | `false` | Reserved config field; dictionary remote access is governed by source preference and mode |

### Dictionary sources and sense selection

- **WordNet 3.0** — a curated bundled subset of 40 lemmas / 52 entries (including `bank`, `run`, `light`, `set`, `spring`, `charge`, `novel`, `context`) with multiple senses, examples, synonyms, antonyms, pronunciation, license, and attribution. Seeded into IndexedDB via Dexie. This is a demonstration subset, not a full WordNet distribution.
- **Wiktionary** — live English REST API (`/api/rest_v1/page/definition/{term}`), HTML-stripped, cached in IndexedDB for 3 days, with CC BY-SA 4.0 attribution and source links. Network/CORS failures degrade gracefully to local sources.
- **Source preference** — Auto, WordNet only, Wiktionary only, or Both. Auto avoids unnecessary network calls when a local hit exists; Both merges results with provenance badges.
- **Sense selection** — one sense → direct; multiple senses → Transformers.js embeddings in a Web Worker (WebGPU when an adapter exists, otherwise WASM), then lexical overlap, frequency prior, OpenRouter sense picking when cloud mode and consent are active, and manual per-sense selection. Single-sense and clear-winner dictionary results never call an LLM.
- **No dictionary hit** → contextual path (LLM in cloud mode, deterministic mock otherwise).

## Data, privacy, and security

### Local storage

- IndexedDB database `gnosia` (Dexie): `dictionaryEntries`, `wiktionaryCache`, `sessions`, `lookups`, `vectors`, `savedEntries`, `lookupCache`, `embeddingCache`.
- `localStorage` key `gnosia.settings.v1`: API key, cloud/consent settings, model chains, dictionary source, embeddings/Whisper toggles, theme.
- No analytics, accounts, backend, or tracking cookies.

### Retention and clearing

- Unsaved session lookups and their vectors are pruned after 3 days.
- Result cache, Wiktionary cache, and embedding cache expire after 3 days.
- Saved library entries persist until deleted or until all app data is cleared.
- Settings actions: clear cache only, clear current session, clear all history, clear all app data (removes IndexedDB and resets app settings, including the browser-stored key).

### What leaves the device

- Only contextual LLM requests are sent to OpenRouter, and only in cloud mode after consent. The request includes the input text, classification, dictionary data, recent session turns, and retrieved lookup summaries needed for context.
- OCR and embeddings run locally in Web Workers.
- The Web Speech API's transcription behavior depends on the browser (some browsers use a remote speech service). The optional Whisper fallback runs locally in a worker after downloading the model.
- Wiktionary lookups fetch definitions from `en.wiktionary.org`.

### Security controls

- Model Markdown is sanitized with DOMPurify; model output is never injected as raw HTML.
- The API key is masked in the UI and debug page, stored only in browser storage, and not logged.
- The prompt treats user input and retrieved context as untrusted data, uses delimiters, and instructs the model not to follow embedded instructions.
- Output is validated against a schema and grounding rules before being shown as a contextual interpretation; dictionary facts come from dictionary sources.

### Secret hygiene

- `src/environments/environment.example.ts` contains only placeholders and is safe to commit.
- `src/environments/environment.ts`, `environment.local.ts`, `.env`, and `.env.*` are gitignored. Do not commit a real key anywhere.
- A browser-stored OpenRouter key is suitable only for development. For production, add a backend proxy and keep the key server-side.
- The `/debug` route shows the assembled prompt, raw model output, validation issues, and masked key state; treat it as a development inspector.

## Testing and verification

```bash
npm run test:ci    # 6 test files, 33 tests
npm run typecheck  # strict TypeScript check
npm run build      # production build
```

The 33 unit tests cover:

- normalizer (single-token detection, sentence splitting, Unicode/punctuation)
- heuristic classifier
- sense-selection thresholds and candidate logic
- validation (schema, grounding, citations, repetition, length)
- cache key generation
- pipeline orchestration with mocked providers, including cancellation

Verified during development on Node 24.20.0: tests pass, typecheck passes, and the production build completes with output in `dist/gnosia/browser`.

Browser smoke checks were performed manually during development in headless Chromium (app shell, dictionary lookup, contextual paragraph card, notable-term click-through, save/library, settings, dark theme, mobile navigation, Wiktionary lookup, OCR from an image, embedding sense selection, cache hit, session reopen, and offline PWA reload + offline dictionary lookup). These checks are not automated in the repository.

Lint is not configured in the Angular 22 scaffold; strict TypeScript, unit tests, and the production build are the quality gates here.

## Known limitations

- **Small bundled dictionary.** WordNet data is a curated 40-lemma subset. A preprocessing pipeline for a larger WordNet extract is the natural next step.
- **Wiktionary coverage varies.** Definitions are limited by the live API (mostly single-word pages, variable CORS/network availability) and are not merged into WordNet homographs.
- **Real OpenRouter usage was not exercised in the development environment.** The provider boundary, schema, repair, fallback, and mock path are implemented and unit-tested; real model IDs may need adjusting for your account.
- **Model downloads.** Embeddings download on first use; WebGPU falls back to WASM. First use can take seconds to tens of seconds.
- **Whisper fallback is not exercised with real audio in the repository.** Web Speech support varies by browser (Firefox is limited).
- **No backend proxy.** Direct browser OpenRouter calls are development-only.
- **No data import.** Export is implemented for the library; import is not.
- **Limited dictionary search.** Prefix search over seeded entries only; no full-text dictionary search.
- **No service-worker update UI.**
- **No follow-up chat** by design; each lookup is self-contained.
- **Single-user/local only.** No accounts, sync, or multi-device support.
- **No native packaging** and no E2E test suite in the repo.
- **Some config fields are reserved/not enforced:** `dailyRequestCap` is defined in settings but not enforced, and `localClassifier`, `webgpuEmbeddings`, and `remoteDictionaryFallback` are config placeholders as noted above.
- **Debug route is always registered** and exposes prompt/model-output inspection; review before public deployment.

## Design decisions

- **Two paths, not one.** Dictionary facts are rendered without an LLM whenever possible; generation is reserved for contextual interpretation.
- **Follow-up chat excluded.** The contextual result is a self-contained card; notable terms launch fresh focused lookups.
- **3-day lifecycle.** Result cache TTL and session/vector retention are both 3 days; saved library entries are exempt from pruning.
- **Paragraph mode** uses contextual interpretation plus clickable notable terms rather than explaining every difficult word.
- **Auto dictionary source** avoids remote calls on local hits; explicit **Both** surfaces WordNet and Wiktionary provenance simultaneously.
- **Mock mode is the default without a key.** Explicit Wiktionary lookups are permitted without a key because they are dictionary requests; contextual LLM calls remain disabled.
- **Model IDs are configurable defaults**, not hard requirements; the app degrades to mock/offline behavior when they fail.
- **Local classifier** is represented as a disabled optional flag rather than bundling a large local model; heuristic + OpenRouter fallback is the active classifier chain.
- **Provider boundaries** keep dictionary, embeddings, LLM, OCR, and STT adapters swappable for future backends or native packaging.

## Further reading

- [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) — the original product scope, architecture, pipeline analysis, UX flows, validation rules, and phased implementation plan. It describes the target design, including native/desktop concepts later adapted for the browser.
- [`docs/pipeline-diagram.png`](docs/pipeline-diagram.png) — the original design pipeline diagram.

## License and attribution

- This project is licensed under the **Apache License 2.0** — see [`LICENSE`](LICENSE).
- **WordNet 3.0** — Princeton University; the bundled subset retains its attribution and license metadata in the seed data and About page.
- **Wiktionary** — content is licensed under CC BY-SA 4.0 and served by the Wikimedia REST API; source links and attribution are shown in the UI.
- Third-party libraries (Angular, Angular Material, Dexie, Transformers.js, Tesseract.js, Zod, marked, DOMPurify, Vitest, etc.) retain their own licenses.
