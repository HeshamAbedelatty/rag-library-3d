import { describe, expect, it } from 'vitest';
import { FAILURE_CHIPS, STATION_CARDS, STEP_QUIZZES } from '../src/data/stationMeta';
import { GLOSSARY } from '../src/data/glossary';
import { SCENARIOS } from '../src/data/scenarios';
import {
  JOURNEY_CHAPTERS,
  JOURNEY_STEPS,
  JOURNEY_STEP_IDS,
  getStepPosition,
} from '../src/data/journey';
import {
  getRetrievedCards,
  getScenarioOutcome,
  getStepFlow,
} from '../src/state/scenarioOutcome';
import { WalkthroughStore } from '../src/state/walkthroughStore';

describe('journey integrity', () => {
  it('defines 2 chapters of 4 steps each with complete content', () => {
    expect(JOURNEY_CHAPTERS).toHaveLength(2);
    expect(JOURNEY_CHAPTERS.map((c) => c.id)).toEqual(['document', 'question']);
    expect(JOURNEY_STEPS).toHaveLength(8);
    for (const chapter of JOURNEY_CHAPTERS) {
      expect(chapter.steps).toHaveLength(4);
      chapter.steps.forEach((step, index) => {
        expect(step.chapterId).toBe(chapter.id);
        expect(step.index).toBe(index);
        expect(step.id).toBe(JOURNEY_STEP_IDS[index + (chapter.id === 'question' ? 4 : 0)]);
        expect(step.title.length).toBeGreaterThan(0);
        expect(step.question.length).toBeGreaterThan(0);
        expect(step.callout.length).toBeGreaterThan(0);
        expect(step.summary.length).toBeGreaterThan(40);
        expect(step.terms.length).toBeGreaterThanOrEqual(2);
        expect(step.tradeoffs.pros.length).toBeGreaterThanOrEqual(2);
        expect(step.tradeoffs.cons.length).toBeGreaterThanOrEqual(2);
        expect(step.watchout.length).toBeGreaterThan(0);
        for (const group of step.toggleGroups) {
          expect(group.options.length).toBeGreaterThanOrEqual(2);
          for (const option of group.options) {
            expect(option.id).toBeTruthy();
            expect(option.effect.length).toBeGreaterThan(0);
          }
        }
      });
    }
    // Step ids are unique across both chapters.
    expect(new Set(JOURNEY_STEP_IDS).size).toBe(JOURNEY_STEP_IDS.length);
  });

  it('maps every station to a real step and every station id is used once', () => {
    const stationStepIds = Object.values(STATION_CARDS).map((card) => card.stepId);
    expect(new Set(stationStepIds).size).toBe(stationStepIds.length);
    for (const stepId of stationStepIds) {
      expect(JOURNEY_STEP_IDS).toContain(stepId);
    }
    expect(Object.keys(STATION_CARDS)).toHaveLength(8);
  });

  it('defines 3 running scenarios with keyed step notes for all 8 steps', () => {
    expect(SCENARIOS).toHaveLength(3);
    for (const scenario of SCENARIOS) {
      expect(scenario.chunks.length).toBeGreaterThan(0);
      for (const stepId of JOURNEY_STEP_IDS) {
        expect(scenario.stepNotes[stepId], `Missing step note for ${stepId}`).toBeTruthy();
      }
      for (const chunk of scenario.chunks) {
        expect(chunk.id).toBeTruthy();
        expect(chunk.blurb.length).toBeGreaterThan(0);
      }
    }
  });

  it('defines 6 step quizzes, 4 failure chips, and valid failure targets', () => {
    expect(Object.keys(STEP_QUIZZES)).toHaveLength(6);
    for (const [stepId, quiz] of Object.entries(STEP_QUIZZES)) {
      expect(JOURNEY_STEP_IDS).toContain(stepId);
      expect(quiz.correctIndex).toBeGreaterThanOrEqual(0);
      expect(quiz.correctIndex).toBeLessThan(quiz.options.length);
    }
    expect(FAILURE_CHIPS).toHaveLength(4);
    for (const chip of FAILURE_CHIPS) {
      const position = getStepPosition(chip.stepId);
      const step = JOURNEY_CHAPTERS.find((c) => c.id === position.chapterId)!.steps[
        position.index
      ];
      expect(step).toBeTruthy();
      chip.toggleOverrides.forEach((optionIndex, groupIndex) => {
        expect(optionIndex).toBeLessThan(step.toggleGroups[groupIndex].options.length);
      });
    }
  });

  it('defines a plain-English glossary entry for every listed RAG term', () => {
    for (const step of JOURNEY_STEPS) {
      for (const term of step.terms) {
        expect(GLOSSARY[term], `Missing glossary definition for: ${term}`).toBeTruthy();
        expect(GLOSSARY[term].length).toBeGreaterThan(20);
      }
    }
  });
});

describe('scenario outcomes keyed by step id', () => {
  it('keeps the running-example answer aligned with the selected controls', () => {
    const rateLimit = SCENARIOS[0];
    const webhook = SCENARIOS[2];

    expect(getScenarioOutcome(rateLimit, 'q-answer', [1])).toEqual({
      answer: "I couldn't find that in the provided docs.",
      tone: 'warn',
    });
    expect(getScenarioOutcome(rateLimit, 'q-answer', [2]).tone).toBe('bad');
    expect(getScenarioOutcome(rateLimit, 'q-answer', [2]).answer).toContain('1,000');
    expect(getScenarioOutcome(rateLimit, 'q-answer', [0]).tone).toBe('good');
    expect(getScenarioOutcome(webhook, 'q-answer', [0]).answer).toContain("couldn't find");
    expect(getScenarioOutcome(rateLimit, 'doc-intake', [0]).answer).toContain(
      '100 requests/minute'
    );
    expect(getScenarioOutcome(rateLimit, 'q-rank', [1]).answer).toContain(
      'Four chunks add noise'
    );
    expect(getScenarioOutcome(rateLimit, 'q-search', [2]).tone).toBe('bad');
    expect(getScenarioOutcome(SCENARIOS[1], 'q-search', [0]).answer).toContain(
      'bearer token'
    );
    expect(getScenarioOutcome(rateLimit, 'doc-chunks', [0]).tone).toBe('warn');
  });

  it('keeps the In → What happens → Out strip aligned with the current controls', () => {
    expect(getStepFlow('doc-intake', [0])).toMatchObject({
      action: 'Tag it with source and section metadata',
      output: 'One document record',
    });
    expect(getStepFlow('q-search', [0]).output).toBe('Candidate chunks');
    expect(getStepFlow('q-search', [1]).output).toBe('Meaning-near chunks');
    expect(getStepFlow('q-search', [2]).output).toBe('Meaningless matches');
    expect(getStepFlow('q-rank', [1])).toMatchObject({
      action: 'Rerank and keep the top-k',
      output: 'Top-4 context chunks',
    });
    expect(getStepFlow('q-answer', [1]).output).toBe('Honest abstention');
    expect(getStepFlow('q-answer', [2]).output).toBe(
      'Confident answer from stale data'
    );
    expect(getStepFlow('unknown-step', [])).toEqual({
      input: '',
      action: '',
      output: '',
    });
  });

  it('keeps the top-k chunks by rerank score, aligned unless the models mismatch', () => {
    const scenario = SCENARIOS[0];
    const { cards, aligned } = getRetrievedCards(scenario, [0], [0]);
    expect(aligned).toBe(true);
    // k=2 focused: exactly two chunks kept, relevant ones ranked first.
    expect(cards).toHaveLength(2);
    expect(cards[0].relevant).toBe(true);

    const top4 = getRetrievedCards(scenario, [0], [1]);
    expect(top4.cards).toHaveLength(4);
    expect(top4.cards.length).toBeGreaterThan(cards.length);

    const mismatched = getRetrievedCards(scenario, [2], [0]);
    expect(mismatched.aligned).toBe(false);
    expect(mismatched.cards.length).toBeGreaterThan(0);
  });
});

describe('WalkthroughStore v2', () => {
  it('navigates inside a chapter and hands off between the two journeys', () => {
    const store = new WalkthroughStore();
    expect(store.chapter).toBe('document');
    expect(store.step).toBe(0);
    expect(store.currentStepId()).toBe('doc-intake');

    store.back();
    expect(store.step).toBe(0);
    store.next();
    expect(store.step).toBe(1);
    expect(store.currentStepId()).toBe('doc-chunks');

    // Jump to the end of Part 1; Next crosses into Part 2.
    store.selectStep('document', 3);
    store.next();
    expect(store.chapter).toBe('question');
    expect(store.step).toBe(store.lastStep.question);
    expect(store.currentStepId()).toBe('q-arrive');

    // Back from the first question step returns to the document's last step.
    store.selectStep('question', 0);
    store.back();
    expect(store.chapter).toBe('document');
    expect(store.step).toBe(3);

    // Out-of-range positions clamp.
    store.selectStep('question', 99);
    expect(store.step).toBe(3);
    store.next();
    expect(store.chapter).toBe('question');
    expect(store.step).toBe(3);
  });

  it('remembers each chapter’s last step when switching', () => {
    const store = new WalkthroughStore();
    store.selectStep('document', 2);
    store.selectChapter('question');
    store.selectStep('question', 3);
    store.selectChapter('document');
    expect(store.step).toBe(2);
    store.selectChapter('question');
    expect(store.step).toBe(3);
  });

  it('manages toggles, quizzes, failures, and visited steps by step id', () => {
    const store = new WalkthroughStore();
    store.setToggle('q-rank', 0, 1);
    store.setToggle('doc-chunks', 0, 0);
    expect(store.getToggle('q-rank', 0)).toBe(1);
    expect(store.getToggle('doc-chunks', 0)).toBe(0);
    expect(store.getToggle('doc-chunks', 0)).toBe(0);

    store.setQuizAnswer('q-arrive', 1);
    expect(store.quizAnswers['q-arrive']).toBe(1);

    store.setFailure('bad-cut');
    expect(store.activeFailure).toBe('bad-cut');
    store.setFailure('bad-cut');
    expect(store.activeFailure).toBeNull();

    store.visitStep('doc-store');
    store.visitStep('doc-store');
    expect(store.visitedSteps.has('doc-store')).toBe(true);
    expect(store.visitedSteps.size).toBe(2);

    store.selectStep('question', 3);
    store.setTab('details');
    store.restart();
    expect(store.chapter).toBe('document');
    expect(store.step).toBe(0);
    expect(store.tab).toBe('story');
    expect(store.quizAnswers).toEqual({});
    expect(store.getToggle('q-rank', 0)).toBe(0);
    expect(store.visitedSteps.has('doc-store')).toBe(false);
  });

  it('round-trips version-2 progress and rejects old or malformed saves', () => {
    const store = new WalkthroughStore();
    store.selectStep('question', 2);
    store.selectScenario(2);
    store.setTab('details');
    store.setToggle('q-rank', 0, 1);
    store.setQuizAnswer('q-arrive', 1);
    store.visitStep('doc-store');
    store.visitStep('q-answer');
    store.completeTour();

    const saved = store.toProgress();
    expect(saved.version).toBe(2);
    const restored = new WalkthroughStore();
    expect(restored.restore(saved)).toBe(true);
    expect(restored.toProgress()).toEqual(saved);
    expect(restored.completed).toBe(true);
    expect(restored.chapter).toBe('question');
    expect(restored.step).toBe(2);
    expect([...restored.visitedSteps].sort()).toEqual(
      [...saved.visitedSteps].sort()
    );

    // A version-1 (six-stage) save and malformed payloads are rejected safely.
    const destination = new WalkthroughStore();
    expect(destination.restore({ ...saved, version: 1 })).toBe(false);
    expect(destination.restore({ ...saved, version: 99 })).toBe(false);
    expect(destination.restore({ ...saved, chapter: 'stage' })).toBe(false);
    expect(destination.restore({ ...saved, step: 4 })).toBe(false);
    expect(destination.restore({ ...saved, toggleSelections: {} })).toBe(false);
    expect(destination.restore({ ...saved, visitedSteps: ['not-a-step'] })).toBe(
      false
    );
    expect(destination.restore(null)).toBe(false);
    expect(destination.chapter).toBe('document');
    expect(destination.step).toBe(0);
    expect(destination.completed).toBe(false);
  });

  it('resets scenario, completion, chapter, and visited progress on restart', () => {
    const store = new WalkthroughStore();
    store.selectStep('question', 3);
    store.selectScenario(2);
    store.visitStep('doc-embed');
    store.completeTour();
    store.restart();

    expect(store.chapter).toBe('document');
    expect(store.step).toBe(0);
    expect(store.scenario).toBe(0);
    expect(store.completed).toBe(false);
    expect(store.visitedSteps.has('doc-embed')).toBe(false);
  });
});
