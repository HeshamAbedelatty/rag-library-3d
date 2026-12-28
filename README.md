# RAG Pipeline 3D

A standalone, English LTR, beginner-friendly interactive 3D walkthrough that explains **Retrieval-Augmented Generation (RAG)** using a warm "RAG Pipeline & Research Desk" metaphor — with no black box. The demo is fully illustrative: it does not connect to a live model, embedding API, or vector database.

## What it teaches

The app follows **one document through the whole RAG pipeline** and then **one question through retrieval and generation**, split into two chapters of four stops each (8 guided stops total):

- **Part 1 — The document's journey (Prep Room, "Set Up Once")**
  1. **A document arrives** — raw files are tagged with source and metadata.
  2. **Cutting into index cards** — chunking strategies (too tiny / just right with overlap / too big).
  3. **Grouping by meaning** — embeddings map cards to a shared topic space, so synonyms cluster together.
  4. **The smart card catalog** — a vector store keeps coordinates *plus* the full card text and source label, with fast shortcut layers on top.
- **Part 2 — The question's journey (Reading Room, "Every Time You Ask")**
  5. **The question arrives** — hybrid vs. dense-only search and embedding-model mismatch.
  6. **Searching the catalog** — metadata filters, top-k trade-offs.
  7. **Ranking the table** — top-3 focused results vs. top-6 clutter.
  8. **Writing the cited answer** — grounded generation with `[1]`/`[2]` citations, plus abstention when the corpus can't answer.

Each stop shows an **In → What Happens → Out** flow strip and its real RAG terms, and drives the 3D scene: a single visible actor (document, chunks, question, or answer) moves between stations while the rest of the pipeline stays put.

## Running examples

Three switchable scenarios carry one continuous story across all stops (`src/data/scenarios.ts`):

| Scenario | Question | What it demonstrates |
| --- | --- | --- |
| API rate limit | "What's the rate limit for POST /v2/search?" | Successful retrieval and grounded answer with citation. |
| Auth endpoint | "Which endpoint returns an OAuth token?" | Dense-only search confuses `/v2/auth` variants; hybrid search ranks the exact endpoint first. |
| Webhook retries | "How many times are failed webhooks retried?" | No chunk covers the topic, so the writer abstains honestly. |

Every control changes the displayed pipeline outcome — not just the 3D decoration.

## Features

- **Guided walkthrough** — chapter navigation, per-step micro-toggles, clickable step bar, restart, and whole-pipeline overview camera.
- **Story / Details tabs** — simple narrative plus optional real RAG terms, pros/cons trade-offs, watch-outs, and a quick-check question per stop.
- **Plain-English glossary** — every term is defined inline in the Details tab.
- **Failure explorer** — "Why can it fail?" chips (bad card cut, wrong map/opposite words, missed or cluttered cards, outdated page) highlight the affected station in crimson and explain what went wrong.
- **Clickable 3D props** — raycast picking shows a tooltip popover with a one-sentence explanation and a "go to step" link.
- **Saved progress** — walkthrough position, selected example, quiz answers, visited stages, and guide visibility persist in `localStorage`; a completion summary appears at the end.
- **Responsive & accessible** — guide docks beside the scene on desktop and stacks below it under ~960px; keyboard controls, `prefers-reduced-motion` support, WCAG AA contrast, and a reading-mode fallback when WebGL is unavailable.
- **Performance** — the Three.js scene is lazy-loaded as a separate chunk; the first payload is just the readable shell.

## Tech stack

- **Vite 6 + TypeScript** — build and dev server (`base: './'`, output to `dist/`).
- **Three.js 0.174** — the pipeline diorama, stations, actors, and camera choreography.
- **Vitest + happy-dom** — unit and DOM-level interaction tests (no real WebGL needed).
- **Pure TS state store** (`src/state/walkthroughStore.ts`) — all walkthrough state is framework-free and unit-testable.

## Project structure

```text
src/
├── main.ts                  # Entry point; lazy-loads the 3D scene
├── projectConfig.ts         # Language/direction/step count
├── data/
│   ├── journey.ts           # 2 chapters × 4 steps: titles, copy, toggles, terms, quizzes
│   ├── scenarios.ts         # 3 running examples with chunks, answers, per-step notes
│   ├── libraryMeta.ts       # Clickable prop cards, failure chips, per-step quizzes
│   └── glossary.ts          # Plain-English term definitions
├── state/
│   ├── walkthroughStore.ts  # Framework-free store + localStorage persistence
│   └── scenarioOutcome.ts   # Derives pipeline outcome from scenario + toggles
├── scene/
│   ├── LibrarySceneController.ts  # Renderer, lights, controls, raycaster, WebGL fallback
│   ├── WalkthroughScene.ts        # Scene lifecycle wrapper
│   ├── journeyPlan.ts             # Step → camera/actor/station mapping
│   ├── layout.ts                   # Station positions and room layout constants
│   ├── components/
│   │   ├── LibraryRoom.ts          # Floor, two wings, store, dividers
│   │   └── LibraryProps.ts         # Reusable books, cards, ribbons, labels
│   └── world/
│       └── JourneyWorld.ts         # Builds and animates all stations/actors
├── ui/
│   └── WalkthroughUI.ts     # Tabs, controls, popovers, failures, quiz, keyboard
└── styles/
    └── main.css             # Warm "Paper pipeline" theme, responsive layout
tests/                       # Vitest suites (journey, store, UI, scenarios)
.github/workflows/deploy.yml # GitHub Pages CI: test → build → deploy dist/
```

## Keyboard controls

| Key | Action |
| --- | --- |
| `←` / `→` | Previous or next stop |
| `1`–`4` | Jump to a stop within the current chapter |
| `R` | Reset the 3D camera |
| `G` or `B` | Open or close the guide |
| `Escape` | Close a popover, dialog, or the guide |

The Story tab also includes an "explore each station in words" directory, so the 3D scene is never the only way to reach its explanations.

## Development

```powershell
npm install
npm run dev
```

## Verification

```powershell
npm test          # curriculum, state/persistence, scenario-outcome, DOM interaction tests
npm run build     # tsc --noEmit && vite build → dist/
npm run preview   # serve the production build locally
```

The Vite configuration uses `base: './'` and writes the static production build to `dist/`, so the output can be hosted on any static file host.

## Deployment

The GitHub Pages workflow (`.github/workflows/deploy.yml`) runs `npm ci`, tests, and a production build before deploying `dist/`. Works equally well on Cloudflare Pages, Netlify, or Vercel — all of them only need the static `dist/` output.

## Notes

- The first JavaScript payload contains the readable shell; the Three.js scene is loaded as a separate lazy chunk.
- Walkthrough progress, the selected example, quiz answers, visited stages, and guide visibility are stored in this browser only (`localStorage`).
- Out of scope for v1: live LLM/embedding/vector-DB connections, user file uploads, and deep infrastructure topics (sharding, quantization, replication).
- See `PLAN.md` for the original product brief and `Upgrade_plan.md` for the implemented revision notes.
