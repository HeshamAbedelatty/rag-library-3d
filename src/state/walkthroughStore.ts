import { STEP_QUIZZES } from '../data/stationMeta';
import { SCENARIOS } from '../data/scenarios';
import {
  JOURNEY_CHAPTERS,
  JOURNEY_STEPS,
  getChapter,
  getStep,
} from '../data/journey';
import type { ChapterId } from '../data/journey';

export type WalkthroughTab = 'story' | 'details';

export const CHAPTER_IDS: ChapterId[] = ['document', 'question'];
export const STEPS_PER_CHAPTER = 4;

export interface WalkthroughProgress {
  version: 2;
  chapter: ChapterId;
  step: number;
  scenario: number;
  tab: WalkthroughTab;
  toggleSelections: Record<string, number[]>;
  quizAnswers: Record<string, number>;
  visitedSteps: string[];
  lastStep: Record<ChapterId, number>;
  completed: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampIndex(value: number, max: number): number {
  return Math.max(0, Math.min(max, value));
}

export class WalkthroughStore {
  chapter: ChapterId = 'document';
  step = 0;
  scenario = 0;
  tab: WalkthroughTab = 'story';
  overview = false;
  follow = false;
  activeFailure: string | null = null;
  toggleSelections: Record<string, number[]>;
  quizAnswers: Record<string, number> = {};
  visitedSteps: Set<string>;
  lastStep: Record<ChapterId, number> = { document: 0, question: 0 };
  completed = false;

  constructor(chapter: ChapterId = 'document', step = 0, scenario = 0, tab: WalkthroughTab = 'story') {
    this.chapter = getChapter(chapter).id;
    this.step = clampIndex(step, STEPS_PER_CHAPTER - 1);
    this.scenario = clampIndex(scenario, SCENARIOS.length - 1);
    this.tab = tab;
    this.toggleSelections = {};
    for (const journeyStep of JOURNEY_STEPS) {
      this.toggleSelections[journeyStep.id] = journeyStep.toggleGroups.map((g) => g.defaultIndex);
    }
    this.visitedSteps = new Set([this.currentStepId()]);
  }

  currentStep() {
    return getStep(this.chapter, this.step);
  }

  currentStepId(): string {
    return this.currentStep().id;
  }

  chapterIndex(): number {
    return CHAPTER_IDS.indexOf(this.chapter);
  }

  selectStep(chapterId: ChapterId, step: number): void {
    this.overview = false;
    this.follow = false;
    this.lastStep[this.chapter] = this.step;
    this.chapter = getChapter(chapterId).id;
    this.step = clampIndex(step, STEPS_PER_CHAPTER - 1);
    this.lastStep[this.chapter] = this.step;
  }

  selectChapter(chapterId: ChapterId): void {
    this.overview = false;
    this.follow = false;
    this.lastStep[this.chapter] = this.step;
    this.chapter = getChapter(chapterId).id;
    this.step = this.lastStep[this.chapter];
  }

  next(): void {
    this.overview = false;
    this.follow = false;
    if (this.step < STEPS_PER_CHAPTER - 1) {
      this.step += 1;
    } else if (this.chapter === 'document') {
      // Handoff: the document is shelved; now follow the question.
      this.lastStep.document = this.step;
      this.chapter = 'question';
      this.step = this.lastStep.question;
    }
  }

  back(): void {
    this.overview = false;
    this.follow = false;
    if (this.step > 0) {
      this.step -= 1;
    } else if (this.chapterIndex() > 0) {
      this.lastStep[this.chapter] = this.step;
      this.chapter = CHAPTER_IDS[this.chapterIndex() - 1];
      this.step = this.lastStep[this.chapter];
    }
  }

  visitStep(stepId = this.currentStepId()): void {
    if (JOURNEY_STEPS.some((step) => step.id === stepId)) {
      this.visitedSteps.add(stepId);
    }
  }

  setScenario(scenario: number): void {
    this.scenario = clampIndex(scenario, SCENARIOS.length - 1);
  }

  selectScenario(scenario: number): void {
    this.setScenario(scenario);
  }

  setTab(tab: WalkthroughTab): void {
    this.tab = tab;
  }

  setToggle(stepId: string, groupIndex: number, optionIndex: number): void {
    const step = JOURNEY_STEPS.find((s) => s.id === stepId);
    const group = step?.toggleGroups[groupIndex];
    if (!step || !group || optionIndex < 0 || optionIndex >= group.options.length) return;
    const row = this.toggleSelections[stepId];
    if (!row) return;
    row[groupIndex] = optionIndex;
  }

  applyToggleOverrides(stepId: string, overrides: number[]): void {
    overrides.forEach((optionIndex, groupIndex) => {
      this.setToggle(stepId, groupIndex, optionIndex);
    });
  }

  getToggle(stepId: string, groupIndex = 0): number {
    const step = JOURNEY_STEPS.find((s) => s.id === stepId);
    const group = step?.toggleGroups[groupIndex];
    if (!step || !group) return 0;
    return this.toggleSelections[stepId]?.[groupIndex] ?? group.defaultIndex;
  }

  setQuizAnswer(stepId: string, optionIndex: number): void {
    const quiz = STEP_QUIZZES[stepId];
    if (!quiz || optionIndex < 0 || optionIndex >= quiz.options.length) return;
    this.quizAnswers[stepId] = optionIndex;
  }

  setFailure(failureId: string | null): void {
    this.activeFailure = this.activeFailure === failureId ? null : failureId;
  }

  clearFailure(): void {
    this.activeFailure = null;
  }

  completeTour(): void {
    this.visitStep(this.currentStepId());
    this.completed = true;
  }

  restart(): void {
    this.chapter = 'document';
    this.step = 0;
    this.scenario = 0;
    this.tab = 'story';
    this.overview = false;
    this.follow = false;
    this.activeFailure = null;
    this.toggleSelections = {};
    for (const journeyStep of JOURNEY_STEPS) {
      this.toggleSelections[journeyStep.id] = journeyStep.toggleGroups.map((g) => g.defaultIndex);
    }
    this.quizAnswers = {};
    this.visitedSteps = new Set([this.currentStepId()]);
    this.lastStep = { document: 0, question: 0 };
    this.completed = false;
  }

  toProgress(): WalkthroughProgress {
    const visited = new Set(this.visitedSteps);
    visited.add(this.currentStepId());
    return {
      version: 2,
      chapter: this.chapter,
      step: this.step,
      scenario: this.scenario,
      tab: this.tab,
      toggleSelections: Object.fromEntries(
        Object.entries(this.toggleSelections).map(([key, row]) => [key, [...row]])
      ),
      quizAnswers: { ...this.quizAnswers },
      visitedSteps: [...visited].sort(),
      lastStep: { ...this.lastStep },
      completed: this.completed,
    };
  }

  /**
   * Restores a saved walkthrough only when the full payload is valid.
   * Version-1 (six-stage) saves and malformed payloads are rejected safely.
   */
  restore(raw: unknown): boolean {
    if (!isRecord(raw) || raw.version !== 2) return false;

    const { chapter, step, scenario, tab, completed } = raw;
    if (chapter !== 'document' && chapter !== 'question') return false;
    if (
      typeof step !== 'number' ||
      !Number.isInteger(step) ||
      step < 0 ||
      step >= STEPS_PER_CHAPTER
    ) {
      return false;
    }
    if (
      typeof scenario !== 'number' ||
      !Number.isInteger(scenario) ||
      scenario < 0 ||
      scenario >= SCENARIOS.length
    ) {
      return false;
    }
    if (tab !== 'story' && tab !== 'details') return false;
    if (typeof completed !== 'boolean') return false;

    const toggleSelections: Record<string, number[]> = {};
    for (const journeyStep of JOURNEY_STEPS) {
      const savedRow = isRecord(raw.toggleSelections) ? raw.toggleSelections[journeyStep.id] : undefined;
      if (!Array.isArray(savedRow) || savedRow.length !== journeyStep.toggleGroups.length) {
        return false;
      }
      const row: number[] = [];
      for (let groupIndex = 0; groupIndex < journeyStep.toggleGroups.length; groupIndex++) {
        const optionIndex = savedRow[groupIndex];
        if (
          typeof optionIndex !== 'number' ||
          !Number.isInteger(optionIndex) ||
          optionIndex < 0 ||
          optionIndex >= journeyStep.toggleGroups[groupIndex].options.length
        ) {
          return false;
        }
        row.push(optionIndex);
      }
      toggleSelections[journeyStep.id] = row;
    }

    if (!isRecord(raw.quizAnswers)) return false;
    const quizAnswers: Record<string, number> = {};
    for (const [key, value] of Object.entries(raw.quizAnswers)) {
      const quiz = STEP_QUIZZES[key];
      if (
        !quiz ||
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < 0 ||
        value >= quiz.options.length
      ) {
        return false;
      }
      quizAnswers[key] = value;
    }

    if (!Array.isArray(raw.visitedSteps)) return false;
    const visitedSteps = new Set<string>();
    for (const visited of raw.visitedSteps) {
      if (typeof visited !== 'string' || !JOURNEY_STEPS.some((s) => s.id === visited)) {
        return false;
      }
      visitedSteps.add(visited);
    }

    if (!isRecord(raw.lastStep)) return false;
    const lastStep: Record<ChapterId, number> = { document: 0, question: 0 };
    for (const chapterId of CHAPTER_IDS) {
      const value = raw.lastStep[chapterId];
      if (
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < 0 ||
        value >= STEPS_PER_CHAPTER
      ) {
        return false;
      }
      lastStep[chapterId] = value;
    }

    const targetStepId = getStep(chapter, step).id;
    visitedSteps.add(targetStepId);

    this.chapter = chapter;
    this.step = step;
    this.scenario = scenario;
    this.tab = tab;
    this.toggleSelections = toggleSelections;
    this.quizAnswers = quizAnswers;
    this.visitedSteps = visitedSteps;
    this.lastStep = lastStep;
    this.lastStep[this.chapter] = this.step;
    this.completed = completed;
    this.overview = false;
    this.follow = false;
    this.activeFailure = null;
    return true;
  }
}

export { JOURNEY_CHAPTERS, JOURNEY_STEPS };
