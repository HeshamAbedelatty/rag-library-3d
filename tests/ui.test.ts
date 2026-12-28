// @vitest-environment happy-dom

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type {
  JourneySceneState,
  WalkthroughScene,
} from '../src/scene/WalkthroughScene';
import { JOURNEY_STEPS } from '../src/data/journey';
import { WalkthroughStore } from '../src/state/walkthroughStore';
import { WalkthroughUI } from '../src/ui/WalkthroughUI';

const sourceHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
const sourceCss = readFileSync(join(process.cwd(), 'src/styles/main.css'), 'utf8');
const bodyHtml = sourceHtml
  .match(/<body[^>]*>([\s\S]*?)<\/body>/i)![1]
  .replace(/<script[\s\S]*?<\/script>/gi, '');

class FakeScene implements WalkthroughScene {
  states: JourneySceneState[] = [];
  replayCalls = 0;
  resetCalls = 0;

  applyState(state: JourneySceneState): void {
    this.states.push({
      ...state,
      selections: Object.fromEntries(
        Object.entries(state.selections).map(([key, row]) => [key, [...row]])
      ),
    });
  }

  replayLeg(): void {
    this.replayCalls += 1;
  }

  resetCamera(): void {
    this.resetCalls += 1;
  }
}

function setup(width = 1440, freshStorage = true) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: width < 960 ? 844 : 900,
  });
  if (freshStorage) localStorage.clear();
  document.body.innerHTML = bodyHtml;
  const store = new WalkthroughStore();
  const scene = new FakeScene();
  const ui = new WalkthroughUI(store, scene);
  return { store, scene, ui };
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing test element #${id}`);
  return element as T;
}

function buttonWithText(root: ParentNode, text: string): HTMLButtonElement {
  const button = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
    (candidate) => candidate.textContent?.trim() === text
  );
  if (!button) throw new Error(`No button with text “${text}”`);
  return button;
}

function navButton(index: number): HTMLButtonElement {
  return document.querySelectorAll<HTMLButtonElement>('#stage-nav button')[index];
}

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('layout safeguards', () => {
  it('keeps the guide in normal layout and layers scene overlays above the canvas', () => {
    expect(sourceCss).not.toMatch(/\.walkthrough-panel\s*\{[^}]*\bposition:\s*absolute/);
    expect(sourceCss).toMatch(
      /@media \(min-width: 960px\)[\s\S]*?\.workspace\.panel-open\s*\{[^}]*grid-template-columns:\s*clamp\(/
    );
    expect(sourceCss).toMatch(/\.scene-bottom\s*\{[^}]*z-index:\s*3/);
    expect(sourceCss).toMatch(/\.webgl-error\s*\{[^}]*z-index:\s*6/);
    expect(sourceCss).toMatch(/\.scene-unavailable \.scene-bottom[\s\S]*?display:\s*none/);
    expect(sourceCss).toMatch(/\.welcome-dialog::backdrop/);
  });
});

describe('onboarding and layout controls', () => {
  it('keeps the guide closed on tour start and opens it from Learn more', () => {
    const { store, ui } = setup(390);
    const dialog = byId<HTMLDialogElement>('welcome-dialog');

    expect(dialog.open).toBe(true);
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
    expect(document.activeElement?.id).toBe('btn-welcome-start');

    byId<HTMLButtonElement>('btn-welcome-start').click();

    expect(dialog.open).toBe(false);
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
    expect(store.overview).toBe(false);
    expect(store.chapter).toBe('document');
    expect(store.step).toBe(0);

    byId<HTMLButtonElement>('btn-guide').click();

    expect(byId('workspace').classList.contains('panel-open')).toBe(true);
    expect(document.activeElement?.id).toBe('stage-title');
    expect(localStorage.getItem('rag-library-welcome')).toBe('seen');
    expect(ui).toBeDefined();
  });

  it('makes Just look around open the whole-library overview with the guide closed', () => {
    const { store, scene } = setup(390);

    byId<HTMLButtonElement>('btn-welcome-skip').click();

    expect(byId<HTMLDialogElement>('welcome-dialog').open).toBe(false);
    expect(store.overview).toBe(true);
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
    expect(byId('subtitle-title').textContent).toBe('Two journeys, one library');
    expect(byId('subtitle-kicker').textContent).toBe('Whole Library');
    expect(byId<HTMLButtonElement>('btn-overview').getAttribute('aria-pressed')).toBe('true');
    expect(scene.states.at(-1)?.overview).toBe(true);
    expect(document.activeElement?.id).toBe('subtitle-title');
  });

  it('keeps a visible, keyboard-reachable way to close and reopen the guide on mobile', () => {
    const { ui } = setup(390);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    byId<HTMLButtonElement>('btn-guide').click();

    expect(byId('workspace').classList.contains('panel-open')).toBe(true);
    expect(byId<HTMLButtonElement>('btn-close-guide').hidden).toBe(false);

    byId<HTMLButtonElement>('btn-close-guide').click();
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
    expect(document.activeElement?.id).toBe('btn-guide');

    byId<HTMLButtonElement>('btn-guide').click();
    expect(byId('workspace').classList.contains('panel-open')).toBe(true);
    expect(document.activeElement?.id).toBe('stage-title');

    byId<HTMLButtonElement>('btn-guide').click();
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
    expect(document.activeElement?.id).toBe('btn-guide');
    expect(ui).toBeDefined();
  });

  it('closes the guide with Escape and reopens it with the documented G shortcut', () => {
    setup(390);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    byId<HTMLButtonElement>('btn-guide').click();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
    expect(document.activeElement?.id).toBe('btn-guide');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
    expect(byId('workspace').classList.contains('panel-open')).toBe(true);
    expect(document.activeElement?.id).toBe('stage-title');
  });

  it('uses the skip link to open the guide and move keyboard focus to the lesson', () => {
    setup(390);
    byId<HTMLButtonElement>('btn-welcome-skip').click();
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);

    document.querySelector<HTMLAnchorElement>('.skip-link')!.click();

    expect(byId('workspace').classList.contains('panel-open')).toBe(true);
    expect(document.activeElement?.id).toBe('stage-title');
  });

  it('toggles the overview from the scene toolbar and restores the step view', () => {
    const { store, scene } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();

    const overview = byId<HTMLButtonElement>('btn-overview');
    overview.click();

    expect(store.overview).toBe(true);
    expect(byId('subtitle-title').textContent).toBe('Two journeys, one library');
    expect(byId('subtitle-kicker').textContent).toBe('Whole Library');
    expect(overview.getAttribute('aria-pressed')).toBe('true');
    expect(scene.states.at(-1)?.overview).toBe(true);

    overview.click();

    expect(store.overview).toBe(false);
    expect(byId('subtitle-title').textContent).toBe(JOURNEY_STEPS[0].title);
    expect(byId('subtitle-kicker').textContent).toContain('Part 1 · Step 1 of 4');
    expect(overview.getAttribute('aria-pressed')).toBe('false');
    expect(scene.states.at(-1)?.stepId).toBe('doc-intake');
  });
});

describe('two-journey navigation', () => {
  it('shows a chapter switcher and a four-stop rail per chapter', () => {
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();

    const chapters = Array.from(
      document.querySelectorAll<HTMLButtonElement>('#chapter-nav button')
    );
    expect(chapters).toHaveLength(2);
    expect(chapters[0].textContent).toContain("Document's journey");
    expect(chapters[1].textContent).toContain("Question's journey");

    expect(document.querySelectorAll('#stage-nav button')).toHaveLength(4);
    expect(byId('stage-tag').textContent).toBe('Part 1 · Step 1 of 4');
    expect(byId('wing-tag').textContent).toBe("Document's journey");

    // Switch to Part 2: the rail rebuilds with the question steps.
    chapters[1].click();
    expect(store.chapter).toBe('question');
    expect(store.step).toBe(0);
    expect(byId('stage-tag').textContent).toBe('Part 2 · Step 1 of 4');
    expect(byId('wing-tag').textContent).toBe("Question's journey");
    expect(document.querySelectorAll('#stage-nav button')).toHaveLength(4);
    expect(navButton(0).dataset.stepId).toBe('q-arrive');
  });

  it('labels the handoff step and finishes the tour on the last question step', () => {
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('document', 3);
    byId<HTMLButtonElement>('btn-next').click();

    // After clicking through, we should be on q-arrive; go to the last step.
    store.selectStep('question', 3);
    const next = byId<HTMLButtonElement>('btn-next');
    // Force a re-render through a rail click on step 4.
    navButton(3).click();
    expect(byId('btn-next').textContent).toBe('Finish tour ✓');

    next.click();
    expect(store.completed).toBe(true);
    expect(byId('completion-card').hidden).toBe(false);
    expect(byId('completion-summary').textContent).toContain('of 8');
    expect(byId('completion-score').textContent).toContain('none tried yet');
    expect(document.activeElement?.id).toBe('completion-card');
  });

  it('shows the “Now follow a question” handoff label on the last document step', () => {
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('document', 3);
    // Re-render by clicking the rail's step 4.
    navButton(3).click();
    expect(byId('btn-next').textContent).toBe('Now follow a question →');
    expect(store.chapter).toBe('document');
  });

  it('jumps straight to a step when a station is clicked in the 3D scene', () => {
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();

    // Station directory button for the cabinet.
    const cabinetItem = Array.from(
      document.querySelectorAll<HTMLElement>('#station-list li')
    ).find((li) => li.textContent?.includes('Vector Database Cabinet'));
    const jump = cabinetItem?.querySelector<HTMLButtonElement>('.station-link');
    expect(jump).toBeTruthy();
    jump!.click();
    expect(store.chapter).toBe('document');
    expect(store.step).toBe(3);
    expect(store.currentStepId()).toBe('doc-store');
  });
});

describe('lesson state consistency', () => {
  it('changes the running example when a step control changes the outcome', () => {
    const { store, ui } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('question', 3);
    ui.render();
    navButton(3).click();

    expect(byId('scenario-answer').textContent).toContain('100 requests/minute');
    expect(byId('scenario-answer').dataset.tone).toBe('good');

    buttonWithText(byId('stage-toggles'), 'Missing Doc').click();

    expect(store.getToggle('q-answer', 0)).toBe(1);
    expect(document.activeElement).toBe(
      buttonWithText(byId('stage-toggles'), 'Missing Doc')
    );
    expect(byId('scenario-answer').textContent).toBe(
      "I couldn't find that in the provided docs."
    );
    expect(byId('scenario-answer').dataset.tone).toBe('warn');
    expect(byId('toggle-effect').textContent).toContain('abstains');
    expect(byId('flow-output').textContent).toBe('Honest abstention');

    buttonWithText(byId('stage-toggles'), 'Fresh Index').click();
    expect(document.activeElement).toBe(
      buttonWithText(byId('stage-toggles'), 'Fresh Index')
    );
    expect(byId('scenario-answer').textContent).toContain('100 requests/minute');
    expect(byId('scenario-answer').dataset.tone).toBe('good');
    expect(byId('flow-output').textContent).toContain('Cited answer');
  });

  it('uses all three running examples and never claims an answer for the missing-doc example', () => {
    const { store, ui } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('question', 3);
    ui.render();
    navButton(3).click();
    const picker = byId('scenario-picker');
    const pickerButtons = Array.from(picker.querySelectorAll<HTMLButtonElement>('button'));

    pickerButtons[1].click();
    expect(store.scenario).toBe(1);
    expect(byId('scenario-question').textContent).toContain('OAuth token');

    pickerButtons[2].click();
    expect(store.scenario).toBe(2);
    expect(byId('scenario-question').textContent).toContain('webhooks');
    expect(byId('scenario-answer').textContent).toBe(
      "I couldn't find that in the provided docs."
    );
    expect(byId('scenario-answer').dataset.tone).toBe('warn');
    expect(pickerButtons[2].getAttribute('aria-pressed')).toBe('true');
  });

  it('turns a failure chip into a real failing configuration on its owning step', () => {
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();

    byId<HTMLButtonElement>('btn-failures').click();
    buttonWithText(byId('failure-chips'), 'Low Recall / Noise').click();

    expect(store.chapter).toBe('question');
    expect(store.step).toBe(2);
    expect(store.currentStepId()).toBe('q-rank');
    expect(store.activeFailure).toBe('cluttered-cards');
    expect(store.getToggle('q-rank', 0)).toBe(1);
    expect(byId('scenario-answer').textContent).toContain('Four chunks add noise');
    expect(byId('toggle-effect').textContent).toContain('More recall');
    expect(byId('failure-detail').hidden).toBe(false);
    expect(byId('failure-detail').textContent).toContain('k=4');
    expect(document.activeElement?.id).toBe('failure-detail');

    const activeChip = buttonWithText(byId('failure-chips'), 'Low Recall / Noise');
    expect(activeChip.getAttribute('aria-pressed')).toBe('true');

    byId<HTMLButtonElement>('btn-next').click();

    expect(store.activeFailure).toBeNull();
    expect(byId('failure-detail').hidden).toBe(true);
    expect(activeChip.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows a plain-English definition for every listed RAG term', () => {
    setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    byId<HTMLButtonElement>('tab-details-btn').click();

    expect(byId('tab-details').hidden).toBe(false);
    expect(byId('tab-story').hidden).toBe(true);
    const items = Array.from(byId('terms-list').querySelectorAll('li'));
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].querySelector('strong')?.textContent).toBeTruthy();
    expect(items[0].querySelector('.term-definition')?.textContent?.length).toBeGreaterThan(20);

    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    tabs[1].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
    );
    expect(byId<HTMLButtonElement>('tab-story-btn').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe('tab-story-btn');
  });
});

describe('completion, persistence, follow, and fallback', () => {
  it('restores chapter, step, scenario, tab, quiz answers, toggles, and visited steps after a reload', () => {
    const first = setup(390);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    first.store.selectStep('question', 1);
    byId('scenario-picker').querySelectorAll<HTMLButtonElement>('button')[1].click();
    buttonWithText(byId('stage-toggles'), 'Dense Only').click();
    byId<HTMLButtonElement>('tab-details-btn').click();
    byId<HTMLButtonElement>('tab-details-btn').click();
    const quizButton = byId('quiz').querySelectorAll<HTMLButtonElement>('button')[0];
    quizButton?.click();

    const expected = first.store.toProgress();
    const { store, ui, scene } = setup(390, false);

    expect(store.toProgress()).toEqual(expected);
    expect(store.chapter).toBe('question');
    expect(store.step).toBe(1);
    expect(store.scenario).toBe(1);
    expect(store.tab).toBe('details');
    expect(store.visitedSteps.has('q-search')).toBe(true);
    expect(byId('stage-title').textContent).toBe(JOURNEY_STEPS[5].title);
    expect(byId('tab-details').hidden).toBe(false);
    expect(byId('scenario-question').textContent).toContain('OAuth token');
    expect(byId<HTMLDialogElement>('welcome-dialog').open).toBe(false);
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
    expect(scene.states.at(-1)?.stepId).toBe('q-search');
    expect(ui).toBeDefined();
  });

  it('advances automatically in Play mode and pauses on interaction', () => {
    vi.useFakeTimers();
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    const play = byId<HTMLButtonElement>('btn-play');

    play.click();
    expect(store.follow).toBe(true);
    expect(play.textContent).toBe('Pause');
    expect(play.getAttribute('aria-pressed')).toBe('true');

    vi.advanceTimersByTime(5000);
    expect(store.step).toBe(1);
    expect(store.follow).toBe(true);

    // Interacting with the panel pauses the tour.
    document.querySelector<HTMLButtonElement>('#stage-toggles button')?.click();
    expect(store.follow).toBe(false);
    expect(play.textContent).toBe('Play');

    // Re-enable and let it run to the chapter handoff.
    play.click();
    store.selectStep('document', 3);
    byId<HTMLButtonElement>('btn-next').click();
    expect(store.chapter).toBe('question');
  });

  it('shows the bottom subtitle for the current step and switches it in overview', () => {
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();

    expect(byId('subtitle-title').textContent).toBe(JOURNEY_STEPS[0].title);
    expect(byId('subtitle-callout').textContent).toBe(JOURNEY_STEPS[0].callout);
    expect(byId('subtitle-kicker').textContent).toContain('Part 1 · Step 1 of 4');

    byId<HTMLButtonElement>('btn-overview').click();
    expect(byId('subtitle-title').textContent).toBe('Two journeys, one library');
    expect(byId('subtitle-kicker').textContent).toBe('Whole Library');
    expect(store.overview).toBe(true);
  });

  it('puts each stop’s choices on the scene with a one-line result, guide closed', () => {
    const { store } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();

    // Chunk-size choices appear on the scene for the chunking stop.
    store.selectStep('document', 1);
    navButton(1).click();
    const choices = byId('scene-choices');
    const effect = byId('scene-choice-effect');
    expect(choices.hidden).toBe(false);
    expect(effect.hidden).toBe(false);

    const tiny = buttonWithText(choices, 'Tiny (~64 tok)');
    const justRight = buttonWithText(choices, 'Just Right (~512 + overlap)');
    // Real buttons: keyboard-focusable and announcing the selected option.
    expect(tiny.tagName).toBe('BUTTON');
    expect(justRight.getAttribute('aria-pressed')).toBe('true');
    expect(justRight.classList.contains('active')).toBe(true);
    expect(effect.textContent).toContain('Self-contained chunks');

    // Choices re-render on each click — re-query the fresh buttons.
    buttonWithText(byId('scene-choices'), 'Tiny (~64 tok)').click();
    expect(store.getToggle('doc-chunks', 0)).toBe(0);
    expect(
      buttonWithText(byId('scene-choices'), 'Tiny (~64 tok)').getAttribute('aria-pressed')
    ).toBe('true');
    expect(
      buttonWithText(byId('scene-choices'), 'Just Right (~512 + overlap)').getAttribute(
        'aria-pressed'
      )
    ).toBe('false');
    expect(effect.textContent).toContain('lose context');

    // Dense-only search, abstention, and stale index stay understandable.
    store.selectStep('question', 1);
    navButton(1).click();
    buttonWithText(byId('scene-choices'), 'Dense Only').click();
    expect(store.getToggle('q-search', 0)).toBe(1);
    expect(byId('scene-choice-effect').textContent).toContain('exact identifiers');

    store.selectStep('question', 3);
    navButton(3).click();
    buttonWithText(byId('scene-choices'), 'Missing Doc').click();
    expect(byId('scene-choice-effect').textContent).toContain('abstains');
    buttonWithText(byId('scene-choices'), 'Stale Index').click();
    expect(byId('scene-choice-effect').textContent).toContain('stale');

    // The guide never had to open for any of this.
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);
  });

  it('switches to reading mode when WebGL fails and re-enables the scene controls on recovery', () => {
    const { store, ui } = setup(390);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    expect(byId('workspace').classList.contains('panel-open')).toBe(false);

    ui.handleSceneError('This browser does not support WebGL.');

    expect(byId('webgl-error').hidden).toBe(false);
    expect(byId('webgl-error-message').textContent).toContain('Every lesson still works');
    expect(byId('scene-viewport').classList.contains('scene-unavailable')).toBe(true);
    // Choices and subtitle are hidden by CSS; the guide opens instead.
    expect(sourceCss).toMatch(/\.scene-unavailable \.scene-bottom[\s\S]*?display:\s*none/);
    expect(byId('workspace').classList.contains('panel-open')).toBe(true);
    expect(byId<HTMLButtonElement>('btn-overview').disabled).toBe(true);
    expect(byId<HTMLButtonElement>('btn-play').disabled).toBe(true);
    expect(document.activeElement?.id).toBe('stage-title');

    ui.handleSceneRecovered();

    expect(byId('webgl-error').hidden).toBe(true);
    expect(byId('scene-viewport').classList.contains('scene-unavailable')).toBe(false);
    expect(byId<HTMLButtonElement>('btn-overview').disabled).toBe(false);
    expect(byId<HTMLButtonElement>('btn-play').disabled).toBe(false);
    expect(store.step).toBe(0);
  });
});

describe('data panel follows toggle choices', () => {
  const outText = () => byId('data-out').textContent ?? '';
  const inText = () => byId('data-in').textContent ?? '';
  const toggle = (group: number, option: number) =>
    document.querySelector<HTMLButtonElement>(
      `#stage-toggles button[data-group-index="${group}"][data-option-index="${option}"]`
    )!.click();

  it('chunk size choice updates the doc-chunks panel without changing stops', () => {
    const { store, ui } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('document', 1);
    ui.render();
    const before = outText();
    expect(store.currentStepId()).toBe('doc-chunks');

    toggle(0, 0); // tiny fragments
    expect(store.currentStepId()).toBe('doc-chunks');
    expect(outText()).not.toBe(before);
    expect(outText()).toContain('fragments');

    toggle(0, 2); // huge slabs
    expect(outText()).toContain('slabs');
  });

  it('search style choice updates the q-search panel without changing stops', () => {
    const { store, ui } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('question', 1);
    ui.render();
    const before = outText();
    expect(store.currentStepId()).toBe('q-search');

    toggle(0, 2); // different embedding model
    expect(store.currentStepId()).toBe('q-search');
    expect(outText()).not.toBe(before);
    expect(outText().toLowerCase()).toContain('meaningless');

    toggle(0, 1); // dense only
    expect(outText().toLowerCase()).toContain('dense-only');
  });

  it('top-k choice updates the q-rank panel without changing stops', () => {
    const { store, ui } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('question', 2);
    ui.render();
    const before = outText();
    expect(store.currentStepId()).toBe('q-rank');

    toggle(0, 1); // k=4
    expect(store.currentStepId()).toBe('q-rank');
    expect(outText()).not.toBe(before);
    expect(outText()).toContain('top-k = 4');

    toggle(0, 0); // back to k=2
    expect(outText()).toContain('top-k = 2');
  });

  it('answer outcome choice updates the q-answer panel without changing stops', () => {
    const { store, ui } = setup(1440);
    byId<HTMLButtonElement>('btn-welcome-start').click();
    store.selectStep('question', 3);
    ui.render();
    const before = outText();
    expect(store.currentStepId()).toBe('q-answer');

    toggle(0, 1); // missing doc → abstain
    expect(store.currentStepId()).toBe('q-answer');
    expect(outText()).not.toBe(before);
    expect(outText().toLowerCase()).toContain("couldn't find that in the provided docs");

    toggle(0, 2); // stale index
    expect(outText()).not.toContain("couldn't find that in the provided docs");
    // The prompt side keeps the same kept chunks regardless of outcome.
    expect(inText()).toContain('rules');
  });
});
