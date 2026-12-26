# Smart Library 3D — Beginner-Friendly English RAG Explainer Plan

> **Implementation note:** This file records the original product brief. The usability revision implemented the guide as a normal responsive layout (docked on desktop, stacked below the scene on mobile), meaningful onboarding choices, three selectable running examples, state-consistent outcomes and flow strips, a plain-English glossary, saved progress, a completion summary, linked failure demonstrations, lazy-loaded 3D, and a reading-mode WebGL fallback. See `README.md` and the source for current behavior.

## Goal

Create a **new, standalone** interactive 3D web app in **English (`dir="ltr"`)** that explains **Retrieval-Augmented Generation (RAG)** to complete beginners using a warm, everyday metaphor: **The Smart Library & Research Desk** — with **no black box**.

- **Target location:** `D:\my_project\rag-library-3d` (completely independent from `D:\my_project\rag-3d-explainer`)
- **Audience:** Technical learners (developers, students, PMs) — real RAG terminology (chunking, embeddings, vector store, hybrid search, top-k, grounded generation) inside a friendly library metaphor.
- **Visual style:** Warm **Paper Library** diorama (soft parchment floor, natural oak accents, easy-on-the-eyes cream surfaces, high-contrast readable cards). *(Updated from the original bright white-studio spec for reduced eye strain.)*
- **Hosting target:** 100% static client-side build (`dist/` with `base: './'`), free ($0) on GitHub Pages, Cloudflare Pages, Netlify, or Vercel.

---

## Core Metaphor: How the Library Maps to Real RAG

Instead of starting with a mysterious closed black box, the visitor sees an **open, brightly lit two-wing library studio** on frame 1:

| Library 3D Prop | Plain-English Role | Real RAG Concept (shown as optional badge) |
| :--- | :--- | :--- |
| **Books & Folders Shelf** | Your company or personal files waiting to be organized | Raw Documents (PDF, Docs, Web pages) |
| **Paper Cutter & Sticky-Note Overlap** | Cutting long chapters into bite-sized index cards while repeating the last sentence so nothing gets cut in half | Chunking & Overlap + Metadata tags |
| **Topic Compass / Color Dots** | Grouping cards that *mean* the same thing next to each other (even if they use different words) | Embeddings & Semantic Similarity |
| **Smart Card Catalog Cabinet** | Storing every card's color-dot location **together with its actual text and book/page number** | Vector Store & Fast Index (e.g. HNSW) |
| **Helpful Librarian at the Desk** | Taking your question, finding the **top 3 most useful cards**, filtering out wrong departments, and putting the best one on top | Query Embedding, Metadata Filtering, Top-K & Reranking |
| **Writer's Desk with Footnotes** | Reading only those 3 cards, writing a simple answer, and pointing sticky-note strings back to exact pages (`[1]`, `[2]`) | Prompt Construction, Grounded LLM Generation & Citations |
| **Dusty / Missing Book** | Showing honestly that if a book is outdated or missing, the writer can still be wrong or must say *"I couldn't find this"* | Limitations: Stale data, Missing context, Hallucinations |

---

## Two Clear Wings in the 3D Room

From the very first second, visitors see two color-coded areas side by side:

1. **Back / Left Wing — The Prep Room (`Set Up Once` — Teal `#0f766e`)**
   - *Real term:* **Offline Indexing**
   - Everything done *ahead of time* to turn messy books into a neat, searchable card catalog.
2. **Front / Right Wing — The Reading Room (`Every Time You Ask` — Amber `#b45309` & Indigo `#6d28d9`)**
   - *Real term:* **Online Query & Generation**
   - Everything that happens in a split second *after* a user types a question.

---

## 6-Stage Guided Walkthrough

Every stage answers **one plain-English question**, focuses the camera smoothly on one station in the open library, and offers **one simple interactive toggle**.

### 1. The Smart Library — Big Picture
- **Question answered:** *"Why not just ask an AI from memory?"*
- **3D Scene:** Open panoramic view of the entire bright two-wing library. Side-by-side floating mini-cards contrast **"AI Guessing from Memory"** (no books, amber warning) vs. **"AI Using This Library"** (looks up 3 cards first, cites pages).
- **Simple message:** RAG does **not** teach the AI to memorize your files forever. It simply hands the AI the right pages **at the moment you ask**.
- **Interactive toggle:** `Compare: Memory Only vs. Library Lookup`
- **Button CTA:** `Start the Tour →`

### 2. Preparing the Books & Index Cards (`Prep Room`)
- **Question answered:** *"How do we turn long files into searchable bites?"*
- **3D Scene:** Thick PDF/handbook binders glide through a clean **card-cutting desk**, splitting into neat **index cards** with glowing **overlap ribbons** connecting neighboring cards and small **page/date tabs** clipped on top.
- **Simple message:** Too tiny = loses the story. Too huge = noisy and hard to read. A small overlap keeps sentences whole.
- **Interactive toggle:** 3-way card size switch: `Too Tiny` / `Just Right (Overlap)` / `Too Big`

### 3. Grouping Cards by Meaning (`Prep Room`)
- **Question answered:** *"How does the library find answers when words don't match?"*
- **3D Scene:** Index cards pass through a **sorting lens** and float onto a bright 3D **topic map** where similar ideas cluster naturally (*"vacation days"* sits right beside *"paid time off"* even though no words repeat!).
- **Simple message:** Instead of counting matching words, the system maps each card's **meaning** as a coordinate. *(Important rule: your question and your cards must use the exact same map!)*
- **Interactive toggle:** `Show Synonym Match ("time off" ↔ "vacation")`

### 4. The Smart Card Catalog (`Prep Room`)
- **Question answered:** *"Where are the cards stored so search stays fast?"*
- **3D Scene:** A neat glass **Card Catalog Cabinet** showing two clear things:
  1. **Complete Drawer Folders:** Coordinate dot + **full original card text** + **book title & page number**.
  2. **Fast Shortcut Tabs:** 3 stacked guide layers showing how the librarian jumps right to the right neighborhood instead of checking every single card.
- **Simple message:** Coordinates help you *find* a card fast, so you always keep the **real text and source label** inside the drawer.
- **Interactive toggle:** `Highlight: Full Card Contents` vs. `Fast Shortcut Layers`

### 5. Asking the Librarian (`Reading Room`)
- **Question answered:** *"What happens the moment you ask a question?"*
- **3D Scene:** A friendly **Question Slip** arrives at the Reading Room desk, gets placed onto the **same topic map**, passes through a **Department Filter Gate** (e.g. `HR only`), shoots gentle golden search beams into the Card Catalog, pulls **Top-3** cards onto a **Sorting Tray** (putting the strongest match on top).
- **Simple message:** Grabbing too few cards can miss the answer. Grabbing too many buries the right fact in clutter. And for exact codes (like `HR-402`), combining **exact word search + meaning search** works best!
- **Interactive toggle:**
  - `Cards fetched: 3 (Focused)` vs. `6 (Cluttered)`
  - `Search style: Meaning Only` vs. `Meaning + Exact Words`

### 6. Writing the Cited Answer (`Reading Room`)
- **Question answered:** *"How does the AI write the answer — and can it still be wrong?"*
- **3D Scene:** The 3 chosen index cards slide neatly into a **Prompt Clipboard** (`Rules + Question + 3 Cards`), pass into a glowing **Writer Desk (AI Core)**, and produce a clean **Final Answer Sheet** with crisp ribbon strings connecting `[1]` and `[2]` right back to the exact source cards!
- **Simple message:** Citations make it **easy to check the work**, *not* magically infallible. If the handbook page is outdated, missing, or misread, the answer can still be wrong!
- **Interactive toggle:** `Try: Good Handbook` / `Missing Topic (Say "I don't know")` / `Outdated Page`

---

## Continuous Technical Story (Developer API Docs)

Keep one relatable running story across all 6 stages (clearly marked *"Illustrative demo — not connected to a live AI or database"*):

1. **API Rate Limit (Success + Hybrid Search):**  
   *Question:* `"What's the rate limit for POST /v2/search?"`  
   *Matches:* `"100 requests/minute per API key (API Reference v2.3, §Rate Limits)."`
2. **Auth Endpoint (Exact Identifier):**  
   *Question:* `"Which endpoint returns an OAuth token?"`  
   *Shows:* Dense-only search can confuse `/v2/auth` variants; hybrid search ranks the exact endpoint first.
3. **Webhook Retries (Missing Info → Abstention):**  
   *Question:* `"How many times are failed webhooks retried?"`  
   *Shows:* No chunk covers webhook retries, so the generator abstains honestly.

---

## UI / UX & Accessibility Design

- **Direction:** Standard English **LTR (`lang="en" dir="ltr"`)** — narrative panel cleanly docked on the left (desktop) and stacked below the 3D scene (mobile `< 960px`).
- **Simple, breathable copy:** Short sentences, ~15–30 words per card, zero intimidating jargon upfront. Each stage uses **2 compact tabs**:
  - **Story** — One-line answer + live scenario card + visual `In → What Happens → Out` + interactive toggles
  - **Details** — Optional *"Real RAG Terms"* + pros/cons trade-offs + watch-outs + 1 quick check question (merged to reduce clicks)
- **Controls:**
  - `← Back` / `Next →` buttons, clickable 6-step bar, `Restart`, `Reset View`
  - `Whole Library` overview camera button + `Auto-Play Tour` toggle
  - **`Why Can It Fail?` helper button:** 4 friendly chips (`Bad Card Cut`, `Wrong Map / Opposite Words`, `Missed or Cluttered Cards`, `Outdated Page / Bad Guess`) that ring the affected station in crimson inside the 3D library
  - **Click any 3D prop** (`Raycaster`): Shows a crisp white tooltip popover explaining that object in 1 sentence with a `Go to step` link
  - **Keyboard:** `ArrowRight` = Next, `ArrowLeft` = Back, `1`–`6` = jump to step, `R` = reset camera, `Escape` = close popover
  - **Accessibility & Resilience:** `prefers-reduced-motion: reduce` support, mobile `Expand 3D` toggle, WCAG AA contrast on white theme, and a clear friendly WebGL error card that still lets visitors read the full walkthrough.

---

## Warm Paper Library Color Palette

| Role | Color | Hex |
| :--- | :--- | :--- |
| Studio background / canvas | Warm parchment | `#f3ede1` |
| Panel / card surfaces | Warm off-white | `#fffdf7` |
| Borders / dividers | Warm tan | `#e3d7c3` / `#eadfc9` |
| Main text (ink) | Warm near-black | `#292524` |
| Secondary / muted text | Warm gray-brown | `#44403c` / `#78716c` |
| Warm library wood accents | Soft oak | `#b47b4a` / `#d6b493` |
| **Prep Room (`Set Up Once`)** | Deep teal | `#0f766e` (tint `#f0fdfa`) |
| **Reading Room (`When You Ask`)** | Warm amber | `#b45309` (tint `#fffbeb`) |
| **Writer / AI Desk** | Deep indigo | `#6d28d9` (tint `#f5f3ff`) |
| Overview / links | Cobalt blue | `#1d4ed8` (tint `#eff6ff`) |
| Warnings / Failure rings | Crimson | `#b91c1c` (tint `#fef2f2`) |

---

## Suggested Project Structure

```text
D:\my_project\rag-library-3d\
├── .github/workflows/deploy.yml   # Free GitHub Pages CI (npm ci, test, build, deploy ./dist)
├── index.html                     # English LTR semantic shell
├── package.json                   # Vite + TypeScript + Three.js + Vitest
├── tsconfig.json
├── vite.config.ts                 # base: './', outDir: 'dist'
├── README.md                      # Run, build, test, and free hosting instructions
├── PLAN.md                        # This plan
├── src/
│   ├── main.ts
│   ├── data/
│   │   ├── stages.ts              # 6 simple beginner-friendly English stages + camera poses
│   │   ├── scenarios.ts           # 3 continuous everyday stories
│   │   └── libraryMeta.ts         # Clickable 3D prop cards, failure chips, 6 quick quizzes
│   ├── state/
│   │   └── walkthroughStore.ts    # Pure TS store (unit-testable without DOM/WebGL)
│   ├── scene/
│   │   ├── LibrarySceneController.ts  # Renderer, lighting, OrbitControls, Raycaster, WebGL fallback
│   │   ├── components/
│   │   │   ├── LibraryRoom.ts         # Bright floor, two wings, oak shelves, dividing rug/arch
│   │   │   └── LibraryProps.ts        # Reusable books, index cards, sticky notes, desk helpers
│   │   ├── stages/
│   │   │   ├── OpeningCompareVisual.ts
│   │   │   ├── CardCuttingVisual.ts
│   │   │   ├── TopicMapVisual.ts
│   │   │   ├── CardCatalogVisual.ts
│   │   │   ├── LibrarianDeskVisual.ts
│   │   │   └── WriterDeskVisual.ts
│   │   └── utils/
│   │       └── textSprite.ts          # Crisp white-pill CanvasTexture labels (LTR)
│   ├── ui/
│   │   └── WalkthroughUI.ts       # Tabs, scenarios, popovers, failure map, quiz, keyboard
│   └── styles/
│       └── main.css               # White studio responsive LTR design
└── tests/
    └── walkthrough.test.ts        # Curriculum integrity & store transition tests
```

### Reusable Pieces from `D:\my_project\rag-3d-explainer`
Copy these proven patterns instead of reinventing them:
- `package.json`, `tsconfig.json`, `vite.config.ts` (`base: './'`), `.gitignore`, and `.github/workflows/deploy.yml`
- `src/state/walkthroughStore.ts` architecture (simplified for LTR + library toggles)
- `src/scene/RagSceneController.ts` patterns (`OrbitControls`, `ResizeObserver`, `Raycaster` with hidden-ancestor guard, portrait camera boost, `webglcontextlost` recovery, `prefers-reduced-motion`)
- White-studio lighting & CSS design tokens from `src/styles/main.css`

---

## Implementation Phases

### Phase 1 — Foundation
- Initialize `D:\my_project\rag-library-3d` with Vite + TypeScript + Three.js + Vitest.
- Build English LTR `index.html`, white-studio `main.css`, and `README.md`.

### Phase 2 — Smart Library 3D Diorama
- Build `LibraryRoom.ts` (two clear wings: Prep Room & Reading Room, warm oak & white-studio look).
- Build reusable `LibraryProps.ts` (books, index cards, overlap ribbons, sticky tags, citation strings).
- Build the 6 stage visuals and crisp LTR `textSprite.ts` labels.

### Phase 3 — Beginner Story, Controls & Interactions
- Write simple, accurate English copy in `stages.ts`, `scenarios.ts`, and `libraryMeta.ts`.
- Wire `WalkthroughUI.ts`: 3 tabs, scenario switcher, stage micro-toggles, `Whole Library` camera, `Auto-Play`, `Why Can It Fail?` highlights, clickable 3D prop popovers, and 6-question self-check quiz.

### Phase 4 — Quality & Verification
- Unit tests (`npm test`), strict type-check & production build (`npm run build`).
- Headless browser checks at desktop (`1440×900`) and mobile (`390×844`): zero console errors, zero horizontal overflow, clean 3D framing, LTR keyboard navigation, reduced motion, and WebGL failure fallback card.
- Visual screenshot inspection of every stage, Overview mode, Failure Mode highlight, and Mobile view.

### Phase 5 — Free Deployment
- Push to a new GitHub repo (e.g. `rag-library-3d`).
- Set **Settings → Pages → Source: GitHub Actions** and let `deploy.yml` publish `dist/` for free.

---

## Acceptance Criteria

- Runs completely independently from `D:\my_project\rag-3d-explainer`.
- Default interface and narration are in simple, beginner-friendly English (`lang="en" dir="ltr"`).
- Opens directly onto the **bright, open Smart Library & Research Desk** — zero closed black box.
- Clearly separates **Set Up Once (Prep Room)** from **Every Time You Ask (Reading Room)**.
- Visitors can move forward/back, jump to any step, restart, explore clickable 3D props, switch 3 scenarios, trigger failure highlights, and complete the 6 quick check questions.
- Works cleanly on desktop and mobile viewports and passes `npm test` + `npm run build`.

---

## Not in Scope (v1)

- Connecting to a live LLM, embedding API, or vector database.
- Uploading user PDFs or claiming the demo performs real search.
- Deep production infra topics (sharding, quantization math, distributed replication).

---

## Creating the New Project Folder

When you're ready to start the new project in PowerShell:

```powershell
New-Item -ItemType Directory -Path D:\my_project\rag-library-3d -Force
Copy-Item D:\my_project\rag-3d-explainer\RAG_LIBRARY_3D_PLAN.md D:\my_project\rag-library-3d\PLAN.md
```

Then open `D:\my_project\rag-library-3d` as your workspace and begin Phase 1.
