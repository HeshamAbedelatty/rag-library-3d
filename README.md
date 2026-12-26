# Smart Library 3D

A standalone, English LTR, beginner-friendly interactive 3D explanation of Retrieval-Augmented Generation (RAG). The demo is illustrative: it does not connect to a live model, embedding API, or vector database.

## What is included

- Six guided stages covering chunking, embeddings, vector storage, retrieval, and grounded generation.
- Three switchable running examples: API rate limit, auth endpoint, and webhook retries.
- Stage controls that change the displayed pipeline outcome instead of only changing the 3D decoration.
- A failure explorer that applies a matching failing setup and explains what happened.
- A plain-English glossary, quick checks, saved progress, and a completion summary.
- A responsive guide that sits beside the scene on desktop and below it on small screens.
- Lazy-loaded 3D rendering with a reading-mode fallback when WebGL is unavailable.

## Keyboard controls

| Key | Action |
| --- | --- |
| `←` / `→` | Previous or next stage |
| `1`–`6` | Jump to a stage |
| `R` | Reset the 3D camera |
| `G` or `B` | Open or close the guide |
| `Escape` | Close a popover, dialog, or the guide |

The Story tab also includes an “Explore each station in words” directory, so the 3D scene is never the only way to reach its explanations.

## Development

```powershell
npm install
npm run dev
```

## Verification

```powershell
npm test
npm run build
npm run preview
```

`npm test` runs the curriculum, state/persistence, scenario-outcome, and DOM-level interaction tests. The Vite configuration uses `base: './'` and writes the static production build to `dist/`.

## Notes

- The first JavaScript payload contains the readable shell; the Three.js scene is loaded as a separate chunk.
- Walkthrough progress, the selected example, quiz answers, visited stages, and guide visibility are stored in this browser only.
- The GitHub Pages workflow runs tests and a production build before deploying `dist/`.
