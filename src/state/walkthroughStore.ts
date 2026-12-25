import { RAG_STAGES } from '../data/stages';

export type WalkthroughTab = 'story' | 'details';

export class WalkthroughStore {
  stage = 0;
  scenario = 0;
  tab: WalkthroughTab = 'story';
  wholeLibrary = false;
  autoPlay = false;
  activeFailure: string | null = null;
  toggleSelections: number[][];
  quizAnswers: Record<number, number> = {};

  constructor(stage = 0, scenario = 0, tab: WalkthroughTab = 'story') {
    this.stage = Math.max(0, Math.min(RAG_STAGES.length - 1, stage));
    this.scenario = Math.max(0, scenario);
    this.tab = tab;
    this.toggleSelections = RAG_STAGES.map((s) => s.toggleGroups.map((g) => g.defaultIndex));
  }

  next(): void {
    this.wholeLibrary = false;
    this.stage = Math.min(RAG_STAGES.length - 1, this.stage + 1);
  }

  back(): void {
    this.wholeLibrary = false;
    this.stage = Math.max(0, this.stage - 1);
  }

  selectStage(stage: number): void {
    this.wholeLibrary = false;
    this.stage = Math.max(0, Math.min(RAG_STAGES.length - 1, stage));
  }

  setScenario(scenario: number): void {
    this.scenario = Math.max(0, scenario);
  }

  setTab(tab: WalkthroughTab): void {
    this.tab = tab;
  }

  setToggle(stageIndex: number, groupIndex: number, optionIndex: number): void {
    const groups = this.toggleSelections[stageIndex];
    if (!groups || groupIndex < 0 || groupIndex >= groups.length) return;
    groups[groupIndex] = optionIndex;
  }

  getToggle(stageIndex: number, groupIndex = 0): number {
    return this.toggleSelections[stageIndex]?.[groupIndex] ?? 0;
  }

  setQuizAnswer(stageIndex: number, optionIndex: number): void {
    this.quizAnswers[stageIndex] = optionIndex;
  }

  setFailure(failureId: string | null): void {
    this.activeFailure = this.activeFailure === failureId ? null : failureId;
  }

  restart(): void {
    this.stage = 0;
    this.tab = 'story';
    this.wholeLibrary = false;
    this.autoPlay = false;
    this.activeFailure = null;
    this.toggleSelections = RAG_STAGES.map((s) => s.toggleGroups.map((g) => g.defaultIndex));
    this.quizAnswers = {};
  }
}
