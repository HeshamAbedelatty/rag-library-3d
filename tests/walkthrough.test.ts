import { describe, expect, it } from 'vitest';
import { FAILURE_CHIPS, PROP_CARDS, STAGE_QUIZZES } from '../src/data/libraryMeta';
import { SCENARIOS } from '../src/data/scenarios';
import { RAG_STAGES } from '../src/data/stages';
import { WalkthroughStore } from '../src/state/walkthroughStore';

describe('curriculum integrity', () => {
  it('defines 6 complete stages with toggles, terms, and tradeoffs', () => {
    expect(RAG_STAGES).toHaveLength(6);
    for (const stage of RAG_STAGES) {
      expect(stage.title.length).toBeGreaterThan(0);
      expect(stage.question.length).toBeGreaterThan(0);
      expect(stage.toggleGroups.length).toBeGreaterThanOrEqual(1);
      expect(stage.terms.length).toBeGreaterThanOrEqual(2);
      expect(stage.tradeoffs.pros.length).toBeGreaterThanOrEqual(2);
      expect(stage.tradeoffs.cons.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('defines 3 running scenarios with notes for all 6 stages', () => {
    expect(SCENARIOS).toHaveLength(3);
    for (const scenario of SCENARIOS) {
      expect(scenario.stageNotes).toHaveLength(6);
    }
  });

  it('defines 6 stage quizzes, 4 failure chips, and 6 clickable prop cards', () => {
    expect(STAGE_QUIZZES).toHaveLength(6);
    expect(FAILURE_CHIPS).toHaveLength(4);
    expect(Object.keys(PROP_CARDS)).toHaveLength(6);
  });
});

describe('WalkthroughStore', () => {
  it('navigates and clamps stage boundaries', () => {
    const store = new WalkthroughStore();
    expect(store.stage).toBe(0);
    store.back();
    expect(store.stage).toBe(0);
    store.next();
    expect(store.stage).toBe(1);
    store.selectStage(99);
    expect(store.stage).toBe(5);
    store.next();
    expect(store.stage).toBe(5);
  });

  it('manages toggles, quizzes, failures, and restart', () => {
    const store = new WalkthroughStore();
    store.setToggle(4, 0, 1);
    store.setToggle(4, 1, 0);
    expect(store.getToggle(4, 0)).toBe(1);
    expect(store.getToggle(4, 1)).toBe(0);

    store.setQuizAnswer(2, 1);
    expect(store.quizAnswers[2]).toBe(1);

    store.setFailure('bad-cut');
    expect(store.activeFailure).toBe('bad-cut');
    store.setFailure('bad-cut');
    expect(store.activeFailure).toBeNull();

    store.selectStage(3);
    store.setTab('details');
    store.restart();
    expect(store.stage).toBe(0);
    expect(store.tab).toBe('story');
    expect(store.quizAnswers).toEqual({});
    expect(store.getToggle(4, 0)).toBe(0);
  });
});
