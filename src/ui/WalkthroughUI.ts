import { FAILURE_CHIPS, STATION_CARDS, STEP_QUIZZES } from '../data/stationMeta';
import type { FailureChipMeta } from '../data/stationMeta';
import { GLOSSARY } from '../data/glossary';
import { SCENARIOS } from '../data/scenarios';
import {
  JOURNEY_CHAPTERS,
  JOURNEY_STEPS,
  getChapter,
  getStepById,
  getStepPosition,
  globalStepIndex,
} from '../data/journey';
import type { ChapterId, StageToggleGroup } from '../data/journey';
import { buildEmbedItems } from '../scene/embedSpace';
import type { EmbedMode, VectorPickInfo } from '../scene/embedSpace';
import type {
  JourneySceneState,
  WalkthroughScene,
} from '../scene/WalkthroughScene';
import { getScenarioOutcome, getStepFlow } from '../state/scenarioOutcome';
import { renderSceneData } from './sceneData';
import { WalkthroughStore } from '../state/walkthroughStore';
import type { WalkthroughTab } from '../state/walkthroughStore';

const FOLLOW_DWELL_MS = 3800;
const PROGRESS_STORAGE_KEY = 'rag-library-progress-v2';
const PANEL_STORAGE_KEY = 'rag-library-panel';
const WELCOME_STORAGE_KEY = 'rag-library-welcome';

export class WalkthroughUI {
  private followTimer: number | null = null;
  private followToken = 0;
  private panelOpen = false;
  private lastRenderedStep: string | null = null;
  private lastRenderedChapter: ChapterId | null = null;
  private lastRenderedOverview = false;
  private completionDismissed = false;
  private sceneReady = false;
  private sceneController: WalkthroughScene | null;
  private selectedVector: VectorPickInfo | null = null;
  private lastScenarioIndex = -1;

  private readonly workspace = this.mustQuery<HTMLElement>('#workspace');
  private readonly skipLink = this.mustQuery<HTMLAnchorElement>('.skip-link');
  private readonly panel = this.mustQuery<HTMLElement>('#walkthrough-panel');
  private readonly viewport = this.mustQuery<HTMLElement>('#scene-viewport');
  private readonly guideButton = this.mustQuery<HTMLButtonElement>('#btn-guide');
  private readonly closeGuideButton = this.mustQuery<HTMLButtonElement>('#btn-close-guide');
  private readonly chapterNav = this.mustQuery<HTMLElement>('#chapter-nav');
  private readonly stageNav = this.mustQuery<HTMLElement>('#stage-nav');
  private readonly progressFill = this.mustQuery<HTMLElement>('#progress-fill');
  private readonly stageTag = this.mustQuery<HTMLElement>('#stage-tag');
  private readonly wingTag = this.mustQuery<HTMLElement>('#wing-tag');
  private readonly chapterNote = this.mustQuery<HTMLElement>('#chapter-note');
  private readonly stageTitle = this.mustQuery<HTMLElement>('#stage-title');
  private readonly stageQuestion = this.mustQuery<HTMLElement>('#stage-question');
  private readonly scenarioCard = this.mustQuery<HTMLElement>('.scenario-card');
  private readonly scenarioToggle = this.mustQuery<HTMLButtonElement>('#btn-scenario-toggle');
  private readonly scenarioPicker = this.mustQuery<HTMLElement>('#scenario-picker');
  private readonly scenarioQuestion = this.mustQuery<HTMLElement>('#scenario-question');
  private readonly scenarioStageNote = this.mustQuery<HTMLElement>('#scenario-stage-note');
  private readonly scenarioAnswer = this.mustQuery<HTMLElement>('#scenario-answer');
  private readonly tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.tab-btn'));
  private readonly tabPanels = Array.from(document.querySelectorAll<HTMLElement>('.tab-panel'));
  private readonly storyText = this.mustQuery<HTMLElement>('#story-text');
  private readonly flowIn = this.mustQuery<HTMLElement>('#flow-in');
  private readonly flowAction = this.mustQuery<HTMLElement>('#flow-action');
  private readonly flowOutput = this.mustQuery<HTMLElement>('#flow-output');
  private readonly stationList = this.mustQuery<HTMLElement>('#station-list');
  private readonly toggles = this.mustQuery<HTMLElement>('#stage-toggles');
  private readonly toggleEffect = this.mustQuery<HTMLElement>('#toggle-effect');
  private readonly termsList = this.mustQuery<HTMLElement>('#terms-list');
  private readonly prosList = this.mustQuery<HTMLElement>('#pros-list');
  private readonly consList = this.mustQuery<HTMLElement>('#cons-list');
  private readonly watchoutText = this.mustQuery<HTMLElement>('#watchout-text');
  private readonly quizBox = this.mustQuery<HTMLElement>('#quiz');
  private readonly quizFeedback = this.mustQuery<HTMLElement>('#quiz-feedback');
  private readonly completionCard = this.mustQuery<HTMLElement>('#completion-card');
  private readonly completionSummary = this.mustQuery<HTMLElement>('#completion-summary');
  private readonly completionScore = this.mustQuery<HTMLElement>('#completion-score');
  private readonly completionReviewButton = this.mustQuery<HTMLButtonElement>('#btn-completion-review');
  private readonly completionRestartButton = this.mustQuery<HTMLButtonElement>('#btn-completion-restart');
  private readonly failureButton = this.mustQuery<HTMLButtonElement>('#btn-failures');
  private readonly failureChips = this.mustQuery<HTMLElement>('#failure-chips');
  private readonly failureDetail = this.mustQuery<HTMLElement>('#failure-detail');
  private readonly backButton = this.mustQuery<HTMLButtonElement>('#btn-back');
  private readonly restartButton = this.mustQuery<HTMLButtonElement>('#btn-restart');
  private readonly nextButton = this.mustQuery<HTMLButtonElement>('#btn-next');
  private readonly overviewButton = this.mustQuery<HTMLButtonElement>('#btn-overview');
  private readonly replayButton = this.mustQuery<HTMLButtonElement>('#btn-replay');
  private readonly scenePrev = this.mustQuery<HTMLButtonElement>('#scene-prev');
  private readonly sceneNext = this.mustQuery<HTMLButtonElement>('#scene-next');
  private readonly playButton = this.mustQuery<HTMLButtonElement>('#btn-play');
  private readonly sceneChoices = this.mustQuery<HTMLElement>('#scene-choices');
  private readonly sceneChoiceEffect = this.mustQuery<HTMLElement>('#scene-choice-effect');
  private readonly vectorPicks = this.mustQuery<HTMLElement>('#vector-picks');
  private readonly vectorPickDetail = this.mustQuery<HTMLElement>('#vector-pick-detail');
  private readonly sceneScenario = this.mustQuery<HTMLElement>('#scene-scenario');
  private readonly sceneData = this.mustQuery<HTMLElement>('#scene-data');
  private readonly subtitleKicker = this.mustQuery<HTMLElement>('#subtitle-kicker');
  private readonly subtitleTitle = this.mustQuery<HTMLElement>('#subtitle-title');
  private readonly subtitleCallout = this.mustQuery<HTMLElement>('#subtitle-callout');
  private readonly welcomeDialog = this.mustQuery<HTMLDialogElement>('#welcome-dialog');
  private readonly welcomeStart = this.mustQuery<HTMLButtonElement>('#btn-welcome-start');
  private readonly welcomeSkip = this.mustQuery<HTMLButtonElement>('#btn-welcome-skip');
  private readonly errorPanel = this.mustQuery<HTMLElement>('#webgl-error');
  private readonly errorMessage = this.mustQuery<HTMLElement>('#webgl-error-message');
  private readonly errorReloadButton = this.mustQuery<HTMLButtonElement>('#btn-webgl-reload');
  private readonly errorGuideButton = this.mustQuery<HTMLButtonElement>('#btn-webgl-guide');
  private readonly liveAnnouncement = this.mustQuery<HTMLElement>('#stage-announcement');

  constructor(
    private readonly store: WalkthroughStore,
    initialScene: WalkthroughScene | null = null
  ) {
    this.sceneController = initialScene;
    this.sceneReady = initialScene !== null;
    this.restoreProgress();
    this.bindStaticControls();
    this.buildScenarioPicker();
    this.buildSceneScenarioPicker();
    this.buildStationDirectory();
    this.renderChapterNav();
    this.renderStageNav();
    this.renderFailureChips();
    this.render();

    try {
      const stored = localStorage.getItem(PANEL_STORAGE_KEY);
      this.panelOpen = stored === 'open';
    } catch {
      this.panelOpen = false;
    }
    this.applyPanelState();
    this.setSceneControlsDisabled(!this.sceneReady);
    this.maybeShowWelcome();
  }

  // ---------------------------------------------------------------------------
  // Persistence and layout
  // ---------------------------------------------------------------------------

  private restoreProgress(): void {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (raw) this.store.restore(JSON.parse(raw));
    } catch {
      // Corrupt or unavailable storage falls back to a fresh walkthrough.
      // Version-1 (six-stage) saves live under a different key and are ignored.
    }
  }

  private persistProgress(): void {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(this.store.toProgress()));
    } catch {
      // The walkthrough still works when storage is unavailable.
    }
  }

  private isWelcomeOpen(): boolean {
    return this.welcomeDialog.hasAttribute('open');
  }

  private maybeShowWelcome(): void {
    try {
      if (localStorage.getItem(WELCOME_STORAGE_KEY) === 'seen') return;
    } catch {
      // Show the welcome when storage is unavailable.
    }
    const progress = this.store.toProgress();
    this.welcomeStart.textContent =
      progress.step > 0 || progress.visitedSteps.length > 1 || this.store.chapter === 'question'
        ? 'Continue the tour'
        : 'Start the tour';
    try {
      this.welcomeDialog.showModal();
    } catch {
      this.welcomeDialog.setAttribute('open', '');
    }
    this.welcomeStart.focus();
  }

  private dismissWelcome(): void {
    if (this.welcomeDialog.open) {
      this.welcomeDialog.close();
    } else {
      this.welcomeDialog.removeAttribute('open');
    }
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, 'seen');
    } catch {
      // Ignore storage errors.
    }
  }

  private startTour(): void {
    this.stopFollow();
    this.dismissWelcome();
    this.store.overview = false;
    this.store.selectStep('document', this.store.lastStep.document);
    this.setPanelOpen(false, { persist: true });
    this.render();
  }

  private lookAround(): void {
    this.stopFollow();
    this.dismissWelcome();
    this.clearFailureSelection();
    this.store.overview = true;
    this.setPanelOpen(false, { persist: true });
    this.render();
    this.subtitleTitle.focus({ preventScroll: true });
  }

  private applyPanelState(): void {
    this.workspace.classList.toggle('panel-open', this.panelOpen);
    this.guideButton.setAttribute('aria-expanded', String(this.panelOpen));
    this.guideButton.title = this.panelOpen
      ? 'Close the learning guide'
      : 'Open the learning guide';
    this.closeGuideButton.hidden = !this.panelOpen;
    this.scenePrev.hidden = this.panelOpen;
    this.sceneNext.hidden = this.panelOpen;
  }

  private setPanelOpen(
    open: boolean,
    options: { persist?: boolean; reveal?: boolean; focusHeading?: boolean; returnFocus?: boolean } = {}
  ): void {
    this.panelOpen = open;
    if (options.persist !== false) {
      try {
        localStorage.setItem(PANEL_STORAGE_KEY, open ? 'open' : 'closed');
      } catch {
        // Ignore storage errors.
      }
    }
    this.applyPanelState();
    if (open) {
      if (options.reveal) this.revealPanel();
      if (options.focusHeading) this.focusStageHeading();
    } else if (options.returnFocus) {
      this.guideButton.focus({ preventScroll: true });
      if (window.innerWidth < 960) {
        this.viewport.scrollIntoView?.({ block: 'start' });
      }
    }
  }

  private revealPanel(): void {
    if (window.innerWidth < 960) {
      this.panel.scrollIntoView?.({ block: 'start' });
    }
  }

  private focusStageHeading(): void {
    this.stageTitle.focus({ preventScroll: true });
  }

  private toggleGuide(): void {
    this.stopFollow();
    if (this.panelOpen) {
      this.setPanelOpen(false, { persist: true, returnFocus: true });
    } else {
      this.setPanelOpen(true, { persist: true, reveal: true, focusHeading: true });
    }
  }

  private setSceneControlsDisabled(disabled: boolean): void {
    this.overviewButton.disabled = disabled;
    this.replayButton.disabled = disabled;
    this.playButton.disabled = disabled;
  }

  private buildSceneState(): JourneySceneState {
    return {
      stepId: this.store.currentStepId(),
      chapterId: this.store.chapter,
      scenarioIndex: this.store.scenario,
      selections: this.store.toggleSelections,
      overview: this.store.overview,
    };
  }

  private syncSceneState(): void {
    this.sceneController?.applyState(this.buildSceneState());
  }

  attachScene(sceneController: WalkthroughScene): void {
    this.sceneController = sceneController;
    this.sceneReady = true;
    this.errorPanel.hidden = true;
    this.viewport.classList.remove('scene-unavailable');
    this.setSceneControlsDisabled(false);
    this.syncSceneState();
    this.syncFollowButton();
  }

  handleSceneError(message: string): void {
    this.stopFollow();
    this.sceneReady = false;
    this.errorMessage.textContent = `${message} Every lesson still works in the reading guide. Reload the page to try the 3D view again.`;
    this.errorPanel.hidden = false;
    this.viewport.classList.add('scene-unavailable');
    this.setSceneControlsDisabled(true);
    this.panelOpen = true;
    this.applyPanelState();
    this.revealPanel();
    this.focusStageHeading();
  }

  handleSceneRecovered(): void {
    this.sceneReady = true;
    this.errorPanel.hidden = true;
    this.viewport.classList.remove('scene-unavailable');
    this.setSceneControlsDisabled(false);
    this.syncSceneState();
    this.syncFollowButton();
  }

  /** Station meshes report their owning step — jump straight to it. */
  goToStepById(stepId: string): void {
    const position = getStepPosition(stepId);
    this.goToStep(position.chapterId, position.index, { focusHeading: true });
  }

  /** The token finished its leg — Play mode waits, then advances. */
  handleLegSettled(): void {
    if (this.store.follow) this.scheduleFollowAdvance();
  }

  // ---------------------------------------------------------------------------
  // Static controls and generated directories
  // ---------------------------------------------------------------------------

  private bindStaticControls(): void {
    this.skipLink.addEventListener('click', (event) => {
      event.preventDefault();
      this.stopFollow();
      this.setPanelOpen(true, { persist: true, reveal: true, focusHeading: true });
    });

    this.tabButtons.forEach((button, index) => {
      button.addEventListener('click', () => {
        const tab = (button.dataset.tab as WalkthroughTab) || 'story';
        this.activateTab(tab);
      });
      button.addEventListener('keydown', (event) => {
        let nextIndex: number | null = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % this.tabButtons.length;
        if (event.key === 'ArrowLeft') {
          nextIndex = (index - 1 + this.tabButtons.length) % this.tabButtons.length;
        }
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = this.tabButtons.length - 1;
        if (nextIndex === null) return;
        event.preventDefault();
        event.stopPropagation();
        const nextButton = this.tabButtons[nextIndex];
        const nextTab = (nextButton.dataset.tab as WalkthroughTab) || 'story';
        this.activateTab(nextTab);
        nextButton.focus();
      });
    });

    this.failureButton.addEventListener('click', () => {
      this.stopFollow();
      const opening = this.failureChips.hidden;
      this.failureChips.hidden = !opening;
      this.failureButton.setAttribute('aria-expanded', String(opening));
      if (!opening) this.clearFailureSelection();
    });

    this.backButton.addEventListener('click', () => {
      this.stopFollow();
      this.clearFailureSelection();
      this.stepBy(-1, { focusHeading: true });
    });

    this.nextButton.addEventListener('click', () => {
      this.stopFollow();
      this.clearFailureSelection();
      this.stepBy(1, { focusHeading: true });
    });

    this.restartButton.addEventListener('click', () => this.restartTour());
    this.restartButton.title = 'Reset progress, quick checks, and example choices';

    this.overviewButton.addEventListener('click', () => this.toggleOverview());
    this.replayButton.addEventListener('click', () => {
      this.stopFollow();
      this.sceneController?.replayLeg();
    });
    this.playButton.addEventListener('click', () => {
      if (this.store.follow) this.stopFollow();
      else this.startFollow();
    });
    this.guideButton.addEventListener('click', () => this.toggleGuide());
    this.closeGuideButton.addEventListener('click', () => {
      this.stopFollow();
      this.setPanelOpen(false, { persist: true, returnFocus: true });
    });

    this.scenePrev.addEventListener('click', () => {
      this.stopFollow();
      this.clearFailureSelection();
      this.stepBy(-1, { focusHeading: false });
    });
    this.sceneNext.addEventListener('click', () => {
      this.stopFollow();
      this.clearFailureSelection();
      this.stepBy(1, { focusHeading: false });
    });

    this.welcomeStart.addEventListener('click', () => this.startTour());
    this.welcomeSkip.addEventListener('click', () => this.lookAround());
    this.welcomeDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.lookAround();
    });

    this.scenarioToggle.addEventListener('click', () => {
      this.stopFollow();
      const collapsed = this.scenarioCard.classList.toggle('collapsed');
      this.scenarioToggle.setAttribute('aria-expanded', String(!collapsed));
    });

    this.completionReviewButton.addEventListener('click', () => {
      this.completionDismissed = true;
      this.renderCompletion();
      this.panel.scrollTop = 0;
      this.focusStageHeading();
    });
    this.completionRestartButton.addEventListener('click', () => this.restartTour());

    this.errorReloadButton.addEventListener('click', () => window.location.reload());
    this.errorGuideButton.addEventListener('click', () => {
      this.setPanelOpen(true, { persist: true, reveal: true, focusHeading: true });
    });

    this.panel.addEventListener('pointerdown', () => {
      if (this.store.follow) this.stopFollow();
    });
    this.panel.addEventListener('focusin', () => {
      if (this.store.follow) this.stopFollow();
    });
    this.viewport.addEventListener('pointerdown', (event) => {
      if (this.store.follow && event.target !== this.playButton) this.stopFollow();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stopFollow();
    });

    document.addEventListener('keydown', (event) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (this.isWelcomeOpen()) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      const key = event.key;
      if (key === 'Escape') {
        if (this.panelOpen) {
          this.stopFollow();
          this.setPanelOpen(false, { persist: true, returnFocus: true });
        }
        return;
      }
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        if (target?.closest('[role="tab"]')) return;
        const delta = key === 'ArrowRight' ? 1 : -1;
        const before = this.store.currentStepId();
        if (delta > 0) this.store.next();
        else this.store.back();
        if (this.store.currentStepId() === before) return;
        event.preventDefault();
        this.stopFollow();
        this.clearFailureSelection();
        this.render();
        if (this.panelOpen) this.focusStageHeading();
        return;
      }
      if (/^[1-4]$/.test(key)) {
        const index = Number(key) - 1;
        const step = getChapter(this.store.chapter).steps[index];
        if (!step) return;
        event.preventDefault();
        this.stopFollow();
        this.clearFailureSelection();
        this.goToStep(this.store.chapter, index, { focusHeading: true });
        return;
      }
      if (key.toLowerCase() === 'r') {
        this.sceneController?.resetCamera();
      } else if (key.toLowerCase() === 'g' || key.toLowerCase() === 'b') {
        this.toggleGuide();
      }
    });

  }

  private buildScenarioPicker(): void {
    this.scenarioPicker.replaceChildren();
    SCENARIOS.forEach((scenario, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = scenario.name;
      button.dataset.scenarioIndex = String(index);
      button.addEventListener('click', () => this.selectScenario(index));
      this.scenarioPicker.append(button);
    });
  }

  private buildStationDirectory(): void {
    this.stationList.replaceChildren();
    const ordered = Object.values(STATION_CARDS).sort((a, b) => {
      const posA = getStepPosition(a.stepId);
      const posB = getStepPosition(b.stepId);
      return globalStepIndex(posA.chapterId, posA.index) - globalStepIndex(posB.chapterId, posB.index);
    });
    ordered.forEach((meta) => {
      const item = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = meta.title;
      const description = document.createElement('p');
      description.textContent = meta.description;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'station-link';
      button.textContent = 'Jump to this step';
      button.setAttribute('aria-label', `Jump to ${meta.title}`);
      button.addEventListener('click', () => {
        this.stopFollow();
        this.clearFailureSelection();
        this.goToStepById(meta.stepId);
      });
      item.append(title, description, button);
      this.stationList.append(item);
    });
  }

  // ---------------------------------------------------------------------------
  // Step, scenario, toggle, quiz, and failure rendering
  // ---------------------------------------------------------------------------

  private activateTab(tab: WalkthroughTab): void {
    this.stopFollow();
    this.store.setTab(tab);
    this.renderTabs();
    this.persistProgress();
  }

  /** The same running-example picker, mirrored on the scene for guide-closed use. */
  private buildSceneScenarioPicker(): void {
    this.sceneScenario.replaceChildren();
    SCENARIOS.forEach((scenario, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = scenario.name;
      button.dataset.scenarioIndex = String(index);
      button.addEventListener('click', () => this.selectScenario(index));
      this.sceneScenario.append(button);
    });
  }

  private selectScenario(index: number): void {
    this.stopFollow();
    this.clearFailureSelection();
    this.store.selectScenario(index);
    this.render();
  }

  private goToStep(
    chapterId: ChapterId,
    stepIndex: number,
    options: { resetScroll?: boolean; focusHeading?: boolean } = {}
  ): void {
    this.store.selectStep(chapterId, stepIndex);
    this.render();
    if (options.resetScroll !== false) {
      this.panel.scrollTop = 0;
      if (this.panelOpen) this.revealPanel();
    }
    if (options.focusHeading && this.panelOpen) {
      this.focusStageHeading();
    }
  }

  private stepBy(
    delta: number,
    options: { resetScroll?: boolean; focusHeading?: boolean } = {}
  ): void {
    const before = this.store.currentStepId();
    if (delta > 0) {
      if (this.store.chapter === 'question' && this.store.step === 3) {
        this.finishTour();
        return;
      }
      this.store.next();
    } else {
      this.store.back();
    }
    if (this.store.currentStepId() === before) return;
    this.clearFailureSelection();
    this.render();
    if (options.resetScroll !== false) {
      this.panel.scrollTop = 0;
      if (this.panelOpen) this.revealPanel();
    }
    if (options.focusHeading && this.panelOpen) this.focusStageHeading();
  }

  private toggleOverview(): void {
    if (!this.sceneReady) return;
    this.stopFollow();
    this.clearFailureSelection();
    this.store.overview = !this.store.overview;
    this.render();
  }

  private renderChapterNav(): void {
    this.chapterNav.replaceChildren();
    JOURNEY_CHAPTERS.forEach((chapter, chapterIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${chapterIndex + 1} · ${chapter.id === 'document' ? "Document's journey" : "Question's journey"}`;
      button.dataset.chapterId = chapter.id;
      button.title = chapter.subtitle;
      button.addEventListener('click', () => {
        this.stopFollow();
        this.clearFailureSelection();
        this.store.selectChapter(chapter.id);
        this.render();
      });
      this.chapterNav.append(button);
    });
  }

  private renderChapterNavState(): void {
    this.chapterNav.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
      const active = button.dataset.chapterId === this.store.chapter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      const chapterObj = JOURNEY_CHAPTERS.find((c) => c.id === button.dataset.chapterId);
      const visited = Boolean(
        chapterObj?.steps.some((s) => this.store.visitedSteps.has(s.id))
      );
      button.classList.toggle('visited', visited);
    });
  }

  private renderStageNav(): void {
    this.stageNav.replaceChildren();
    const chapter = getChapter(this.store.chapter);
    chapter.steps.forEach((step, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(index + 1);
      button.title = step.title;
      button.setAttribute('aria-label', `Go to step ${index + 1}: ${step.title}`);
      button.dataset.stepId = step.id;
      button.addEventListener('click', () => {
        this.stopFollow();
        this.clearFailureSelection();
        this.goToStep(this.store.chapter, index, { focusHeading: true });
      });
      this.stageNav.append(button);
    });
  }

  private renderStageNavState(): void {
    const chapter = getChapter(this.store.chapter);
    this.stageNav.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
      const stepId = button.dataset.stepId;
      const stepIndex = chapter.steps.findIndex((s) => s.id === stepId);
      const isActive = stepId === this.store.currentStepId();
      const visited = stepId ? this.store.visitedSteps.has(stepId) : false;
      button.classList.toggle('visited', visited);
      button.classList.toggle('active', isActive);
      button.textContent = isActive ? String(stepIndex + 1) : visited ? '✓' : String(stepIndex + 1);
      if (isActive) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      const step = chapter.steps[stepIndex];
      if (step) {
        button.setAttribute(
          'aria-label',
          `Go to step ${stepIndex + 1}: ${step.title}${visited ? ' (visited)' : ''}`
        );
      }
    });
  }

  private renderFailureChips(): void {
    this.failureChips.replaceChildren();
    FAILURE_CHIPS.forEach((chip) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.failureId = chip.id;
      button.textContent = chip.label;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => this.handleFailureChip(chip));
      this.failureChips.append(button);
    });
  }

  private handleFailureChip(chip: FailureChipMeta): void {
    this.stopFollow();
    if (this.store.activeFailure === chip.id) {
      this.store.setFailure(chip.id);
      this.failureDetail.hidden = true;
      this.renderFailureSelection();
      return;
    }

    this.store.clearFailure();
    this.store.setFailure(chip.id);
    this.store.applyToggleOverrides(chip.stepId, chip.toggleOverrides);
    const position = getStepPosition(chip.stepId);
    this.store.selectStep(position.chapterId, position.index);
    this.failureDetail.textContent = chip.detail;
    this.failureDetail.hidden = false;
    this.render();
    this.renderFailureSelection();
    this.failureDetail.focus({ preventScroll: true });
    this.failureDetail.scrollIntoView?.({ block: 'nearest' });
  }

  private clearFailureSelection(): void {
    this.store.clearFailure();
    this.failureDetail.hidden = true;
    this.renderFailureSelection();
  }

  private renderFailureSelection(): void {
    this.failureChips.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
      const active = button.dataset.failureId === this.store.activeFailure;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  private renderTabs(): void {
    this.tabButtons.forEach((button) => {
      const active = button.dataset.tab === this.store.tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    this.tabPanels.forEach((panel) => {
      panel.hidden = panel.id !== `tab-${this.store.tab}`;
    });
  }

  private renderScenario(): void {
    const scenario = SCENARIOS[this.store.scenario] ?? SCENARIOS[0];
    const stepId = this.store.currentStepId();
    this.scenarioPicker.querySelectorAll<HTMLButtonElement>('button').forEach((button, index) => {
      const active = index === this.store.scenario;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    this.sceneScenario.querySelectorAll<HTMLButtonElement>('button').forEach((button, index) => {
      const active = index === this.store.scenario;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    this.scenarioQuestion.textContent = scenario.question;
    this.scenarioStageNote.textContent = scenario.stepNotes[stepId] ?? '';
    const selections = this.store.toggleSelections[stepId] ?? [];
    const outcome = getScenarioOutcome(scenario, stepId, selections);
    this.scenarioAnswer.textContent = outcome.answer;
    this.scenarioAnswer.dataset.tone = outcome.tone;
  }

  private renderFlow(): void {
    const stepId = this.store.currentStepId();
    const flow = getStepFlow(stepId, this.store.toggleSelections[stepId] ?? []);
    this.flowIn.textContent = flow.input;
    this.flowAction.textContent = flow.action;
    this.flowOutput.textContent = flow.output;
  }

  /** One toggle group (label + option buttons) shared by panel and scene. */
  private buildToggleGroup(
    stepId: string,
    group: StageToggleGroup,
    groupIndex: number,
    focusRoot: HTMLElement
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'toggle-group';
    const label = document.createElement('span');
    label.className = 'toggle-label';
    label.textContent = `${group.label}:`;
    row.append(label);

    const selections = this.store.toggleSelections[stepId] ?? [];
    const selected = selections[groupIndex] ?? group.defaultIndex;

    group.options.forEach((option, optionIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option.label;
      button.dataset.groupIndex = String(groupIndex);
      button.dataset.optionIndex = String(optionIndex);
      const active = optionIndex === selected;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      button.addEventListener('click', () =>
        this.applyToggle(stepId, groupIndex, optionIndex, focusRoot)
      );
      row.append(button);
    });

    return row;
  }

  private applyToggle(
    stepId: string,
    groupIndex: number,
    optionIndex: number,
    focusRoot?: HTMLElement
  ): void {
    this.stopFollow();
    this.clearFailureSelection();
    this.store.setToggle(stepId, groupIndex, optionIndex);
    this.renderToggles();
    this.renderScenario();
    this.renderFlow();
    this.renderSceneChoices();
    this.renderSceneDataPanel(this.store.currentStepId());
    this.persistProgress();
    this.syncSceneState();
    focusRoot
      ?.querySelector<HTMLButtonElement>(
        `button[data-group-index="${groupIndex}"][data-option-index="${optionIndex}"]`
      )
      ?.focus({ preventScroll: true });
  }

  private renderToggles(): void {
    const stepId = this.store.currentStepId();
    const step = this.store.currentStep();
    const selections = this.store.toggleSelections[stepId] ?? [];

    this.toggles.replaceChildren();
    const effects: string[] = [];

    if (step.toggleGroups.length === 0) {
      const note = document.createElement('p');
      note.className = 'toggle-note';
      note.textContent = 'No choices on this stop — just watch the token travel.';
      this.toggles.append(note);
      this.toggleEffect.textContent = '';
      return;
    }

    step.toggleGroups.forEach((group, groupIndex) => {
      const selected = selections[groupIndex] ?? group.defaultIndex;
      const selectedOption = group.options[selected];
      if (selectedOption) effects.push(selectedOption.effect);
      this.toggles.append(this.buildToggleGroup(stepId, group, groupIndex, this.toggles));
    });

    this.toggleEffect.textContent = effects.join(' ');
  }

  /** The chunking mode currently selected for the document's chunks. */
  private currentEmbedMode(): EmbedMode {
    const step = getStepById('doc-chunks');
    const group = step?.toggleGroups[0];
    const selections = this.store.toggleSelections['doc-chunks'] ?? [];
    const optionId = group?.options[selections[0] ?? group.defaultIndex]?.id;
    return optionId === 'tiny' || optionId === 'huge' ? optionId : 'just-right';
  }

  private vectorItems() {
    const scenario = SCENARIOS[this.store.scenario] ?? SCENARIOS[0];
    return buildEmbedItems(scenario, this.currentEmbedMode());
  }

  /** A vector point was tapped in the 3D scene — show its chunk and numbers. */
  handleVectorPick(pick: VectorPickInfo): void {
    this.selectedVector = { ...pick, numbers: [...pick.numbers] };
    this.sceneController?.selectVector?.(pick.index);
    this.renderVectorPicks();
  }

  private selectVectorIndex(index: number): void {
    const item = this.vectorItems()[index];
    if (!item) return;
    this.selectedVector = {
      index,
      label: item.label,
      blurb: item.blurb,
      cluster: item.cluster,
      numbers: [...item.numbers],
    };
    this.sceneController?.selectVector?.(index);
    this.renderVectorPicks();
  }

  /**
   * Pick chips mirror the 3D vector points: tappable on screen and fully
   * keyboard-selectable as ordinary buttons.
   */
  private renderVectorPicks(): void {
    const stepId = this.store.currentStepId();
    const show =
      this.sceneReady &&
      !this.store.overview &&
      stepId === 'doc-embed';
    this.vectorPicks.hidden = !show;
    if (!show) {
      if (this.selectedVector) {
        this.selectedVector = null;
        this.sceneController?.selectVector?.(null);
      }
      this.vectorPicks.replaceChildren();
      this.vectorPickDetail.hidden = true;
      this.vectorPickDetail.textContent = '';
      return;
    }

    const items = this.vectorItems();
    if (this.selectedVector && this.selectedVector.index >= items.length) {
      this.selectedVector = null;
      this.sceneController?.selectVector?.(null);
    }
    this.vectorPicks.replaceChildren();
    items.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'vector-pick';
      button.textContent = item.label;
      const active = this.selectedVector?.index === index;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      button.title = `${item.cluster} — show the chunk text and illustrative vector`;
      button.addEventListener('click', () => this.selectVectorIndex(index));
      this.vectorPicks.append(button);
    });

    const picked = this.selectedVector ? items[this.selectedVector.index] : undefined;
    this.vectorPickDetail.textContent = picked
      ? `${picked.label} · ${picked.cluster} — ${picked.blurb} Vector ≈ [${picked.numbers.join(', ')}] (illustrative).`
      : '';
    this.vectorPickDetail.hidden = !picked;
  }

  /** The In/Out data panel mirrors the stop's data; pure DOM, works without WebGL. */
  private renderSceneDataPanel(stepId: string): void {
    const overview = this.store.overview;
    this.sceneData.hidden = overview;
    if (overview) return;
    renderSceneData(this.sceneData, {
      stepId,
      scenarioIndex: this.store.scenario,
      selections: this.store.toggleSelections,
    });
  }

  /** The stop's choices live on the 3D scene itself, with a one-line result. */
  private renderSceneChoices(): void {
    const step = this.store.currentStep();
    const show = !this.store.overview && step.toggleGroups.length > 0;
    this.sceneChoices.hidden = !show;
    this.sceneChoiceEffect.hidden = !show;
    this.sceneChoices.replaceChildren();
    this.sceneChoiceEffect.textContent = '';
    if (!show) return;

    const effects: string[] = [];
    const selections = this.store.toggleSelections[step.id] ?? [];
    step.toggleGroups.forEach((group, groupIndex) => {
      this.sceneChoices.append(
        this.buildToggleGroup(step.id, group, groupIndex, this.sceneChoices)
      );
      const selectedOption = group.options[selections[groupIndex] ?? group.defaultIndex];
      if (selectedOption) effects.push(selectedOption.effect);
    });
    this.sceneChoiceEffect.textContent = effects.join(' ');
  }

  private renderQuiz(): void {
    const stepId = this.store.currentStepId();
    const quiz = STEP_QUIZZES[stepId];
    const chosen = this.store.quizAnswers[stepId];

    this.quizBox.replaceChildren();
    if (!quiz) {
      this.quizFeedback.textContent = '';
      this.quizFeedback.className = 'quiz-feedback';
      return;
    }
    const heading = document.createElement('strong');
    heading.textContent = `Quick check: ${quiz.question}`;
    this.quizBox.append(heading);

    quiz.options.forEach((option, optionIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      const isCorrect = optionIndex === quiz.correctIndex;
      const isChosen = optionIndex === chosen;
      button.setAttribute('aria-pressed', String(isChosen));
      if (chosen !== undefined) {
        if (isCorrect) button.classList.add('correct');
        if (isChosen) button.classList.add(isCorrect ? 'chosen-correct' : 'incorrect');
        let accessibleLabel = option;
        if (isCorrect) accessibleLabel += ' — correct answer';
        if (isChosen && !isCorrect) accessibleLabel += ' — your answer';
        button.setAttribute('aria-label', accessibleLabel);
      }
      button.addEventListener('click', () => {
        this.stopFollow();
        this.store.setQuizAnswer(stepId, optionIndex);
        this.renderQuiz();
        this.persistProgress();
        this.quizBox
          .querySelectorAll<HTMLButtonElement>('button')
          [optionIndex]?.focus({ preventScroll: true });
      });
      this.quizBox.append(button);
    });

    if (chosen === undefined) {
      this.quizFeedback.textContent = '';
      this.quizFeedback.className = 'quiz-feedback';
    } else if (chosen === quiz.correctIndex) {
      this.quizFeedback.textContent = quiz.correctFeedback;
      this.quizFeedback.className = 'quiz-feedback correct';
    } else {
      this.quizFeedback.textContent = quiz.incorrectFeedback;
      this.quizFeedback.className = 'quiz-feedback incorrect';
    }
  }

  private renderTerms(): void {
    const step = this.store.currentStep();
    this.termsList.replaceChildren(
      ...step.terms.map((term) => {
        const li = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = term;
        const definition = document.createElement('span');
        definition.className = 'term-definition';
        definition.textContent = GLOSSARY[term] ?? 'A key term used in this step.';
        li.append(name, definition);
        return li;
      })
    );
  }

  private renderCompletion(): void {
    const isLast = this.store.chapter === 'question' && this.store.step === 3;
    const show = this.store.completed && isLast && !this.completionDismissed;
    this.completionCard.hidden = !show;
    if (!show) return;

    const visited = this.store.visitedSteps.size;
    this.completionSummary.textContent =
      visited === JOURNEY_STEPS.length
        ? 'You visited every stop on both journeys. You can revisit any step, retry a quick check, or start over.'
        : `You reached the end after visiting ${visited} of ${JOURNEY_STEPS.length} stops. Use the chapter switcher and numbered steps to revisit anything you skipped.`;

    let answered = 0;
    let correct = 0;
    let total = 0;
    for (const step of JOURNEY_STEPS) {
      const quiz = STEP_QUIZZES[step.id];
      if (!quiz) continue;
      total += 1;
      const answer = this.store.quizAnswers[step.id];
      if (answer === undefined) continue;
      answered += 1;
      if (answer === quiz.correctIndex) correct += 1;
    }
    const notTried = total - answered;
    this.completionScore.textContent =
      answered === 0
        ? `Quick checks: none tried yet (${notTried} available).`
        : `Quick checks: ${correct} of ${answered} answered correctly · ${notTried} not tried yet.`;
  }

  private finishTour(): void {
    this.stopFollow();
    this.clearFailureSelection();
    this.store.completeTour();
    this.completionDismissed = false;
    this.setPanelOpen(true, { persist: true });
    this.render();
    this.completionCard.scrollIntoView?.({ block: 'center' });
    this.completionCard.focus({ preventScroll: true });
  }

  private restartTour(): void {
    this.stopFollow();
    this.store.restart();
    this.completionDismissed = false;
    this.failureChips.hidden = true;
    this.failureButton.setAttribute('aria-expanded', 'false');
    this.failureDetail.hidden = true;
    this.scenarioCard.classList.remove('collapsed');
    this.scenarioToggle.setAttribute('aria-expanded', 'true');
    this.render();
    this.panel.scrollTop = 0;
    if (this.panelOpen) this.focusStageHeading();
  }

  // ---------------------------------------------------------------------------
  // Follow mode
  // ---------------------------------------------------------------------------

  private startFollow(): void {
    if (!this.sceneReady) return;
    this.clearFailureSelection();
    this.store.follow = true;
    this.syncFollowButton();
    this.scheduleFollowAdvance();
  }

  private stopFollow(): void {
    this.store.follow = false;
    this.followToken += 1;
    if (this.followTimer !== null) {
      window.clearTimeout(this.followTimer);
      this.followTimer = null;
    }
    this.syncFollowButton();
  }

  private syncFollowButton(): void {
    const on = this.store.follow;
    this.playButton.textContent = on ? 'Pause' : 'Play';
    this.playButton.setAttribute('aria-pressed', String(on));
    this.playButton.classList.toggle('active', on);
    this.playButton.title = on
      ? 'Pause the automatic tour'
      : 'Play the tour automatically';
    this.playButton.setAttribute(
      'aria-label',
      on ? 'Pause the automatic tour' : 'Play the tour automatically'
    );
  }

  private scheduleFollowAdvance(): void {
    if (!this.store.follow) return;
    this.followToken += 1;
    const token = this.followToken;
    if (this.followTimer !== null) window.clearTimeout(this.followTimer);
    this.followTimer = window.setTimeout(() => {
      this.followTimer = null;
      if (!this.store.follow || token !== this.followToken) return;
      const before = this.store.currentStepId();
      if (this.store.chapter === 'question' && this.store.step === 3) {
        this.stopFollow();
        this.finishTour();
        return;
      }
      this.store.next();
      // next() clears follow for manual navigation; re-arm it for auto-advance.
      this.store.follow = true;
      if (this.store.currentStepId() === before) {
        this.stopFollow();
        return;
      }
      this.clearFailureSelection();
      this.render();
    }, FOLLOW_DWELL_MS);
  }

  // ---------------------------------------------------------------------------
  // Main render
  // ---------------------------------------------------------------------------

  render(): void {
    const chapter = getChapter(this.store.chapter);
    const step = this.store.currentStep();
    const stepIndex = step.index;
    const chapterIndex = JOURNEY_CHAPTERS.findIndex((c) => c.id === this.store.chapter);
    const stepChanged = this.lastRenderedStep !== step.id;
    const overviewChanged = this.lastRenderedOverview !== this.store.overview;
    this.lastRenderedStep = step.id;
    this.lastRenderedOverview = this.store.overview;
    this.store.visitStep(step.id);

    // A different stop or example invalidates the inspected vector point.
    if (stepChanged || this.store.scenario !== this.lastScenarioIndex) {
      if (this.selectedVector) {
        this.selectedVector = null;
        this.sceneController?.selectVector?.(null);
      }
    }
    this.lastScenarioIndex = this.store.scenario;

    const globalIndex = globalStepIndex(this.store.chapter, stepIndex);
    const wingNames: Record<ChapterId, string> = {
      document: "Document's journey",
      question: "Question's journey",
    };
    const partLabel = `Part ${chapterIndex + 1} · Step ${stepIndex + 1} of ${chapter.steps.length}`;

    this.stageTag.textContent = partLabel;
    this.wingTag.textContent = wingNames[this.store.chapter];
    this.wingTag.className = `wing-tag wing-${this.store.chapter}`;
    this.panel.dataset.wing = this.store.chapter;

    // Part 2 assumes the demo document is already indexed — say so plainly.
    this.chapterNote.hidden = !(
      this.store.chapter === 'question' && !this.store.visitedSteps.has('doc-store')
    );
    if (!this.chapterNote.hidden) {
      this.chapterNote.textContent =
        'Part 2 assumes the demo document is already indexed in the database — the stored chunks are waiting for the question.';
    }

    if (this.store.overview) {
      this.subtitleKicker.textContent = 'Overview';
      this.subtitleKicker.className = 'subtitle-kicker wing-overview';
      this.subtitleTitle.textContent = 'Two journeys, one pipeline';
      this.subtitleCallout.textContent =
        'Teal = the document’s journey · Amber = the question’s journey';
    } else {
      this.subtitleKicker.textContent = `${wingNames[this.store.chapter]} · ${partLabel}`;
      this.subtitleKicker.className = `subtitle-kicker wing-${this.store.chapter}`;
      this.subtitleTitle.textContent = step.title;
      this.subtitleCallout.textContent = step.callout;
    }

    this.stageTitle.textContent = step.title;
    this.stageQuestion.textContent = step.question;
    this.storyText.textContent = step.summary;
    this.renderFlow();
    this.watchoutText.textContent = step.watchout;
    this.renderTerms();

    this.prosList.replaceChildren(
      ...step.tradeoffs.pros.map((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        return li;
      })
    );
    this.consList.replaceChildren(
      ...step.tradeoffs.cons.map((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        return li;
      })
    );

    if (this.lastRenderedChapter !== this.store.chapter) {
      this.lastRenderedChapter = this.store.chapter;
      this.renderStageNav();
    }
    this.renderChapterNavState();
    this.renderStageNavState();
    this.progressFill.style.width = `${((globalIndex + 1) / JOURNEY_STEPS.length) * 100}%`;

    const onLastStep = stepIndex === chapter.steps.length - 1;
    const handoff = this.store.chapter === 'document' && onLastStep;
    const tourDone = this.store.chapter === 'question' && onLastStep;
    this.backButton.disabled = chapterIndex === 0 && stepIndex === 0;
    this.nextButton.disabled = false;
    this.nextButton.textContent = tourDone
      ? this.store.completed
        ? 'View summary ✓'
        : 'Finish tour ✓'
      : handoff
        ? 'Now follow a question →'
        : stepIndex === 0 && chapterIndex === 0
          ? 'Start the Tour →'
          : 'Next →';
    this.scenePrev.disabled = chapterIndex === 0 && stepIndex === 0;
    this.sceneNext.disabled = tourDone;
    this.overviewButton.classList.toggle('active', this.store.overview);
    this.overviewButton.setAttribute('aria-pressed', String(this.store.overview));

    this.renderTabs();
    this.renderScenario();
    this.renderToggles();
    this.renderSceneChoices();
    this.renderVectorPicks();
    this.renderSceneDataPanel(step.id);
    this.renderQuiz();
    this.renderFailureSelection();
    this.renderCompletion();
    this.syncFollowButton();

    if (this.sceneReady) {
      this.syncSceneState();
    }

    if (stepChanged || overviewChanged) {
      this.liveAnnouncement.textContent = this.store.overview
        ? 'Overview. Both journeys are visible — teal for the document, amber for the question.'
        : `${partLabel}: ${step.title}. ${step.question}`;
    }

    this.persistProgress();
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private mustQuery<T extends Element>(selector: string): T {
    const el = document.querySelector<T>(selector);
    if (!el) throw new Error(`Required element not found: ${selector}`);
    return el;
  }
}
