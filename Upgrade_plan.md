Smart Library 3D — Two-Journey Animated Walkthrough Plan
Goal
Reorganize the explainer around two visible journeys instead of six separate stages:

Part 1 — How a document gets stored: a document arrives, is split into chunks, turned into vectors, and saved beside its text and metadata in the vector database.
Part 2 — How a question gets answered: a question arrives, becomes a query vector, searches that same database, collects and ranks chunks, and becomes a cited answer or an abstention.
The same document cards remain in the database between the two parts, so Part 2 visibly uses what Part 1 prepared. On each stop, one clear 3D object travels into that station and transforms there. Its explanation follows the object in an anchored callout, with the full lesson staying in the reading guide.

This builds on the current uncommitted usability work: keep the responsive guide, persistence, accessible controls, failure explorer, completion flow, and reading-mode WebGL fallback.

Success criteria
A newcomer can explain the two journeys in order without reading about six disconnected stages.
Every stop has one visible moving actor: a document, chunk cards, the question, retrieved cards, or the answer sheet.
The document and question routes share one obvious database location.
“Where is the document?” and “What happened to my question?” are always answerable from the 3D view.
Changing a scenario or control changes the relevant cards, path, and outcome without resetting the journey.
The experience remains usable with keyboard, reduced motion, narrow mobile screens, and no WebGL.
1. Replace the six flat stages with two four-stop chapters
Create a JourneyChapter / JourneyStep model. A chapter owns four ordered steps; a step owns its copy, controls, camera focus, token route, and accessibility labels.

Part 1 — Document’s journey
A document arrives: show the raw page and where it came from.
Split into chunks: existing Tiny / Just Right / Huge controls; show one page becoming overlapping cards.
Create embeddings: the chunks pass through the embedding station and gain their meaning coordinates.
Store it in the database: show vector + original text + metadata entering one cabinet record; keep the Payload / HNSW view.
Part 2 — Question’s journey 5. A question arrives: show the question as a speech bubble and explain that it is embedded with the same model as the stored chunks. 6. Search the library: move the query into the shared database; controls cover hybrid, dense-only, and wrong-model retrieval. 7. Rank the matches: bring retrieved cards to a sorting tray; control Top-3 versus Top-6. 8. Write the answer: assemble the prompt, produce a cited answer, or abstain/stale-cite it using the existing three outcomes.
Move the old “Closed-Book vs. Open-Book” material into the welcome/overview as an optional explanation of why these two journeys exist; it should not be a numbered stop. Reuse the current chunking, embedding, storage, retrieval, generation, glossary, quiz, and trade-off content where it still fits. Allow steps without controls, such as document intake and question arrival.

Extend scenario data with a document label, a small set of chunk summaries, and relevance/source metadata. The 3D cabinet and retrieval animation must read these same cards that produce the answer; never hard-code rate-limit cards separately. Update all stageNotes to keyed stepNotes so rearranging steps cannot misalign copy.

2. Make the journey visible in one persistent 3D world
Replace the six mutually exclusive stage groups with one stable world layout. Keep the warm paper-library identity, but build each station once:

Left wing: document intake → chunking table → embedding station.
Centre/back: the single vector database cabinet, reachable from both wings.
Right wing: question desk → search gateway → ranking tray → writer’s desk.
The document route ends at the cabinet. The question route starts at the question desk, travels to that cabinet, returns through ranking, and ends at the writer. Show both routes in Overview, with document steps in teal and question steps in amber. Non-active stations remain visible but dimmed; the active station gets a clear ring/path highlight.

Moving actors
Create reusable 3D tokens rather than animating the station itself:

Document token: a labelled paper card that moves to the cutter, becomes several overlapping chunk cards, gains vector badges, then settles into a labelled drawer. Those stored chunk cards stay available for Part 2.
Question token: a speech-bubble card labelled with the selected question. It gets a query-vector marker, enters the search gateway, pulls matched chunk cards out of the cabinet, sends them to the ranking tray and prompt stack, then produces an answer sheet with source links back to the originating cards.
For the missing-doc example, the search pulls zero relevant cards: the empty tray is intentional and the answer sheet says it cannot find the answer. For the wrong-model example, cards visibly fail to align. For stale or low-quality settings, mark the affected card/answer with the same warning state shown in the guide.
Each stop supplies a route leg and token transformation. On navigation, finish the previous leg, move the token along the leg, and update the callout. Rapid navigation cancels the previous tween and starts cleanly from the current visual position.

Camera, labels, and accessibility
Replace fixed camera poses with per-step focus anchors. Frame the active token and station using the viewport aspect ratio, easing the camera over roughly 700 ms. User orbit interrupts camera movement; Replay re-centres and replays. Keep an overview camera for both routes.
Add a DOM callout pinned to the token’s projected screen position. It shows a short step label and one-sentence explanation; clamp it inside the viewport and flip above/below on narrow screens. Update aria-live once per step, never on every animation frame.
Make stations accessible click targets: clicking a station jumps to its step. Add visible hover/focus titles and keep the step rail as the keyboard/screen-reader path. Replace the old prop popover for pipeline stations with this step navigation.
Under prefers-reduced-motion, jump tokens and camera directly to the final state. Pause decorative animation when the tab is hidden or the canvas is off-screen.
3. Improve the 3D quality without making it heavy
Use one animation timeline/tick instead of bobbing every object independently. Animate only the moving actor, path accents, and active station; keep the rest still.
Add a glowing route line along the current leg, small travelling markers, rank badges on chosen cards, a visible source thread from answer citation to chunk, and stronger active/inactive contrast.
Improve depth with warm key/fill lighting, soft contact shadows, subtle fog/ground shading, and restrained emissive accents. Avoid blurry post-processing or large image assets.
Reuse geometry/material templates and cached text textures; dispose replaced labels. Keep the scene a separate lazy chunk and set measurable targets: no initial-load regression beyond the current ~52 KB entry JS, smooth camera movement on a typical laptop, and reduced work on mobile.
Replace emoji-dependent station labels with consistent badges/icons drawn in code or text so rendering is predictable.
4. Update navigation, state, and scene contracts
Guide: show a two-part chapter switcher, a four-stop rail per part, and labels such as “Part 1 · Step 2 of 4”. Put a “Now follow a question →” action at the end of Part 1 and a completion recap at the end of Part 2.
Scene toolbar: use four compact controls: Guide, Overview, Replay, Follow. Follow advances after the token arrives and a readable dwell, pauses on any interaction, and stops at the end. The R shortcut still resets the camera view.
Entry: “Start the tour” opens Part 1, Step 1. “Just look around” opens the two-route overview. Jumping directly to Part 2 assumes the demo document is already indexed and states that clearly.
State: keep one source of truth for chapter/step, scenario, toggle selections, visited steps, last step per chapter, and completion. Bump saved progress to a new version/key so old six-stage saves are discarded safely rather than mapped incorrectly.
Scene interface: replace setStage / setStageToggles with a JourneySceneState (stepId, chapterId, scenario, selections, overview) plus replayLeg, resetCamera, and follow/motion controls. Callbacks report settled legs, clicked stations, and callout anchors. The controller receives the whole computed state; the UI never drives individual meshes.
Outcome logic: route scenario outcome and flow-strip calculation through step IDs rather than numeric indexes. Each control belongs to the step where it matters: chunking at Part 1 Step 2, storage view at Part 1 Step 4, search mode at Part 2 Step 2, Top-K at Part 2 Step 3, and outcome at Part 2 Step 4. Failure chips jump to the responsible step, set the relevant option, explain the failure, and preserve guide scroll.
5. Verification and delivery
Implement in four reviewable slices:

New journey content/model, scenario chunk data, outcome rules, and persistence migration.
Persistent 3D world, route/animation planner, moving tokens, camera framing, and station selection.
New two-part UI, callout, Follow/Replay controls, failure links, overview, onboarding, and completion.
Visual/performance polish, accessibility pass, docs, and final verification.
Add or update tests for:

Exactly two chapters with four ordered stops each, complete copy, scenario notes for every stop, valid controls, and valid failure targets.
Pure motion planning: correct actor and route per step, document ends in storage, question visits storage and ranking, missing-doc produces zero retrieved cards, durations/bounds remain finite.
Store behavior: chapter jumps, last step per chapter, visited/completion, restart, progress round-trip, and rejection of the old progress format.
DOM flows: chapter switching, Part 1 → Part 2 handoff, steps with no controls, scenario/control consistency, failure jumps across chapters, callout text, Replay/Follow pause behavior, keyboard shortcuts, and reduced-motion calls.
Build and preview serving: all tests pass, strict TypeScript passes, scene remains a lazy chunk, and page/assets load successfully.
Finish with manual browser checks at 1440×900 and 390×844 for token visibility, camera framing, callout placement, station clicks, orbit interruption, reduced motion, tab-hidden pause, and the WebGL fallback. Do not ship until every moving actor is visible at its destination and the guide and 3D always describe the same step and outcome.