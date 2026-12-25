import { FAILURE_CHIPS, PROP_CARDS, STAGE_QUIZZES } from '../data/libraryMeta';
import { SCENARIOS } from '../data/scenarios';
import { RAG_STAGES } from '../data/stages';
import { projectConfig } from '../projectConfig';
import { LibrarySceneController } from '../scene/LibrarySceneController';
import { WalkthroughStore, WalkthroughTab } from '../state/walkthroughStore';

export class WalkthroughUI {
  private autoPlayTimer: number | null = null;
  private popoverStageIndex = 0;
  private panelOpen = true;
  private readonly visitedStages = new Set<number>();

  private readonly panel = this.mustQuery<HTMLElement>('#walkthrough-panel');
  private readonly progressFill = this.mustQuery<HTMLElement>('#progress-fill');
  private readonly scenarioCard = this.mustQuery<HTMLElement>('.scenario-card');
  private readonly scenarioToggle = this.mustQuery<HTMLButtonElement>('#btn-scenario-toggle');
  private readonly workspace = this.mustQuery<HTMLElement>('#workspace');
  private readonly stageNav = this.mustQuery<HTMLElement>('#stage-nav');
  private readonly stageTag = this.mustQuery<HTMLElement>('#stage-tag');
  private readonly wingTag = this.mustQuery<HTMLElement>('#wing-tag');
  private readonly stageTitle = this.mustQuery<HTMLElement>('#stage-title');
  private readonly stageQuestion = this.mustQuery<HTMLElement>('#stage-question');
  private readonly scenarioQuestion = this.mustQuery<HTMLElement>('#scenario-question');
  private readonly scenarioStageNote = this.mustQuery<HTMLElement>('#scenario-stage-note');
  private readonly scenarioAnswer = this.mustQuery<HTMLElement>('#scenario-answer');
  private readonly storyText = this.mustQuery<HTMLElement>('#story-text');
  private readonly flowIn = this.mustQuery<HTMLElement>('#flow-in');
  private readonly flowAction = this.mustQuery<HTMLElement>('#flow-action');
  private readonly flowOutput = this.mustQuery<HTMLElement>('#flow-output');
  private readonly toggles = this.mustQuery<HTMLElement>('#stage-toggles');
  private readonly toggleEffect = this.mustQuery<HTMLElement>('#toggle-effect');
  private readonly termsList = this.mustQuery<HTMLElement>('#terms-list');
  private readonly prosList = this.mustQuery<HTMLElement>('#pros-list');
  private readonly consList = this.mustQuery<HTMLElement>('#cons-list');
  private readonly watchoutText = this.mustQuery<HTMLElement>('#watchout-text');
  private readonly quizBox = this.mustQuery<HTMLElement>('#quiz');
  private readonly quizFeedback = this.mustQuery<HTMLElement>('#quiz-feedback');
  private readonly failureButton = this.mustQuery<HTMLButtonElement>('#btn-failures');
  private readonly failureChips = this.mustQuery<HTMLElement>('#failure-chips');
  private readonly failureDetail = this.mustQuery<HTMLElement>('#failure-detail');
  private readonly backButton = this.mustQuery<HTMLButtonElement>('#btn-back');
  private readonly restartButton = this.mustQuery<HTMLButtonElement>('#btn-restart');
  private readonly nextButton = this.mustQuery<HTMLButtonElement>('#btn-next');
  private readonly wholeLibraryButton = this.mustQuery<HTMLButtonElement>('#btn-whole-library');
  private readonly resetViewButton = this.mustQuery<HTMLButtonElement>('#btn-reset-view');
  private readonly autoPlayButton = this.mustQuery<HTMLButtonElement>('#btn-autoplay');
  private readonly guideButton = this.mustQuery<HTMLButtonElement>('#btn-guide');
  private readonly scenePrev = this.mustQuery<HTMLButtonElement>('#scene-prev');
  private readonly sceneNext = this.mustQuery<HTMLButtonElement>('#scene-next');
  private readonly captionWing = this.mustQuery<HTMLElement>('#caption-wing');
  private readonly captionStage = this.mustQuery<HTMLElement>('#caption-stage');
  private readonly captionTitle = this.mustQuery<HTMLElement>('#caption-title');
  private readonly captionQuestion = this.mustQuery<HTMLElement>('#caption-question');
  private readonly popover = this.mustQuery<HTMLElement>('#prop-popover');
  private readonly popoverTitle = this.mustQuery<HTMLElement>('#popover-title');
  private readonly popoverText = this.mustQuery<HTMLElement>('#popover-text');
  private readonly popoverGoto = this.mustQuery<HTMLButtonElement>('#btn-popover-goto');
  private readonly popoverClose = this.mustQuery<HTMLButtonElement>('#btn-close-popover');
  private readonly welcomeOverlay = this.mustQuery<HTMLElement>('#welcome-overlay');
  private readonly welcomeStart = this.mustQuery<HTMLButtonElement>('#btn-welcome-start');
  private readonly welcomeSkip = this.mustQuery<HTMLButtonElement>('#btn-welcome-skip');

  constructor(
    private readonly store: WalkthroughStore,
    private readonly sceneController: LibrarySceneController
  ) {
    this.bindStaticControls();
    this.renderStageNav();
    this.renderFailureChips();
    this.render();
    try {
      const stored = localStorage.getItem('rag-library-panel');
      this.panelOpen = stored ? stored === 'open' : window.innerWidth >= 960;
    } catch {
      this.panelOpen = window.innerWidth >= 960;
    }
    this.applyPanelState();
    this.maybeShowWelcome();
  }

  private applyPanelState(): void {
    this.workspace.classList.toggle('panel-open', this.panelOpen);
    this.guideButton.setAttribute('aria-expanded', String(this.panelOpen));
    this.guideButton.textContent = this.panelOpen ? '☰ Guide' : '☰ Show Guide';
    this.scenePrev.hidden = this.panelOpen;
    this.sceneNext.hidden = this.panelOpen;
  }

  private togglePanel(): void {
    this.panelOpen = !this.panelOpen;
    try {
      localStorage.setItem('rag-library-panel', this.panelOpen ? 'open' : 'closed');
    } catch {
      // ignore storage errors
    }
    this.applyPanelState();
  }

  private maybeShowWelcome(): void {
    try {
      if (localStorage.getItem('rag-library-welcome') === 'seen') return;
    } catch {
      // localStorage unavailable — show the overlay anyway
    }
    this.welcomeOverlay.hidden = false;
    this.welcomeStart.focus();
  }

  private dismissWelcome(): void {
    this.welcomeOverlay.hidden = true;
    try {
      localStorage.setItem('rag-library-welcome', 'seen');
    } catch {
      // ignore storage errors
    }
  }

  showPropPopover(partId: string): void {
    const meta = PROP_CARDS[partId] ?? {
      title: 'Library Prop',
      description: 'This station represents one step in the Smart Library RAG flow.',
      stageIndex: this.store.stage,
    };
    this.popoverStageIndex = meta.stageIndex;
    this.popoverTitle.textContent = meta.title;
    this.popoverText.textContent = meta.description;
    this.popoverGoto.textContent = `Go to step ${meta.stageIndex + 1} →`;
    this.popover.hidden = false;
  }

  private mustQuery<T extends Element>(selector: string): T {
    const el = document.querySelector<T>(selector);
    if (!el) throw new Error(`Required element not found: ${selector}`);
    return el;
  }

  private bindStaticControls(): void {
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const tab = (button.dataset.tab as WalkthroughTab) || 'story';
        this.store.setTab(tab);
        this.renderTabs();
      });
    });

    this.failureButton.addEventListener('click', () => {
      const opening = this.failureChips.hidden;
      this.failureChips.hidden = !opening;
      this.failureButton.setAttribute('aria-expanded', String(opening));
      if (!opening) {
        this.store.setFailure(null);
        this.failureDetail.hidden = true;
        this.sceneController.setFailureHighlight(null);
        this.renderFailureSelection();
      }
    });

    this.backButton.addEventListener('click', () => {
      this.stopAutoPlay();
      this.store.back();
      this.render();
    });

    this.nextButton.addEventListener('click', () => {
      this.stopAutoPlay();
      this.store.next();
      this.render();
    });

    this.restartButton.addEventListener('click', () => {
      this.stopAutoPlay();
      this.store.restart();
      this.failureChips.hidden = true;
      this.failureDetail.hidden = true;
      this.failureButton.setAttribute('aria-expanded', 'false');
      this.sceneController.setFailureHighlight(null);
      this.render();
    });

    this.wholeLibraryButton.addEventListener('click', () => {
      this.stopAutoPlay();
      this.store.wholeLibrary = !this.store.wholeLibrary;
      if (this.store.wholeLibrary) {
        this.sceneController.showWholeLibrary();
      } else {
        this.sceneController.setStage(this.store.stage);
      }
      this.wholeLibraryButton.classList.toggle('active', this.store.wholeLibrary);
    });

    this.resetViewButton.addEventListener('click', () => {
      this.sceneController.resetView();
    });

    this.autoPlayButton.addEventListener('click', () => {
      if (this.store.autoPlay) {
        this.stopAutoPlay();
      } else {
        this.startAutoPlay();
      }
    });

    this.guideButton.addEventListener('click', () => this.togglePanel());

    this.scenePrev.addEventListener('click', () => {
      this.stopAutoPlay();
      this.store.back();
      this.render();
    });
    this.sceneNext.addEventListener('click', () => {
      this.stopAutoPlay();
      this.store.next();
      this.render();
    });

    this.popoverClose.addEventListener('click', () => {
      this.popover.hidden = true;
    });

    this.popoverGoto.addEventListener('click', () => {
      this.popover.hidden = true;
      this.stopAutoPlay();
      this.store.selectStage(this.popoverStageIndex);
      this.render();
    });

    this.welcomeStart.addEventListener('click', () => this.dismissWelcome());
    this.welcomeSkip.addEventListener('click', () => this.dismissWelcome());

    this.scenarioToggle.addEventListener('click', () => {
      const collapsed = this.scenarioCard.classList.toggle('collapsed');
      this.scenarioToggle.setAttribute('aria-expanded', String(!collapsed));
    });
    this.welcomeOverlay.addEventListener('click', (event) => {
      if (event.target === this.welcomeOverlay) this.dismissWelcome();
    });

    document.addEventListener('keydown', (event) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!this.welcomeOverlay.hidden) {
        if (event.key === 'Escape') this.dismissWelcome();
        if (event.key === 'Enter' && document.activeElement === this.welcomeOverlay) {
          this.dismissWelcome();
        }
        return;
      }
      if (event.key === 'ArrowLeft') {
        this.stopAutoPlay();
        this.store.back();
        this.render();
      } else if (event.key === 'ArrowRight') {
        this.stopAutoPlay();
        this.store.next();
        this.render();
      } else if (/^[1-6]$/.test(event.key)) {
        this.stopAutoPlay();
        this.store.selectStage(Number(event.key) - 1);
        this.render();
      } else if (event.key.toLowerCase() === 'r') {
        this.sceneController.resetView();
      } else if (event.key.toLowerCase() === 'b') {
        this.togglePanel();
      } else if (event.key === 'Escape') {
        if (!this.welcomeOverlay.hidden) {
          this.dismissWelcome();
        } else {
          this.popover.hidden = true;
        }
      }
    });
  }

  private startAutoPlay(): void {
    this.store.autoPlay = true;
    this.autoPlayButton.setAttribute('aria-pressed', 'true');
    this.autoPlayButton.classList.add('active');
    this.autoPlayButton.textContent = 'Pause Tour';
    this.autoPlayTimer = window.setInterval(() => {
      const next = (this.store.stage + 1) % RAG_STAGES.length;
      this.store.selectStage(next);
      this.render();
    }, 5500);
  }

  private stopAutoPlay(): void {
    this.store.autoPlay = false;
    this.autoPlayButton.setAttribute('aria-pressed', 'false');
    this.autoPlayButton.classList.remove('active');
    this.autoPlayButton.textContent = 'Auto-Play Tour';
    if (this.autoPlayTimer !== null) {
      window.clearInterval(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  }

  private renderStageNav(): void {
    this.stageNav.replaceChildren();
    RAG_STAGES.forEach((stage, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(index + 1);
      button.setAttribute('aria-label', `Go to stage ${index + 1}: ${stage.title}`);
      button.addEventListener('click', () => {
        this.stopAutoPlay();
        this.store.selectStage(index);
        this.render();
      });
      this.stageNav.append(button);
    });
  }

  private renderStageNavState(): void {
    this.stageNav.querySelectorAll('button').forEach((btn, i) => {
      const visited = this.visitedStages.has(i);
      btn.classList.toggle('visited', visited);
      if (!btn.classList.contains('active')) {
        btn.textContent = visited ? '✓' : String(i + 1);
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
      button.addEventListener('click', () => {
        this.stopAutoPlay();
        this.store.setFailure(chip.id);
        if (this.store.activeFailure) {
          this.store.selectStage(chip.stageIndex);
          this.failureDetail.textContent = chip.detail;
          this.failureDetail.hidden = false;
          this.render();
          this.sceneController.setFailureHighlight(chip.partId);
        } else {
          this.failureDetail.hidden = true;
          this.sceneController.setFailureHighlight(null);
        }
        this.renderFailureSelection();
      });
      this.failureChips.append(button);
    });
  }

  private renderFailureSelection(): void {
    this.failureChips.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.failureId === this.store.activeFailure);
    });
  }

  private renderTabs(): void {
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((button) => {
      const active = button.dataset.tab === this.store.tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll<HTMLElement>('.tab-panel').forEach((panel) => {
      panel.hidden = panel.id !== `tab-${this.store.tab}`;
    });
  }

  private renderScenario(): void {
    const scenario = SCENARIOS[0];
    this.scenarioQuestion.textContent = scenario.question;
    this.scenarioStageNote.textContent = scenario.stageNotes[this.store.stage] ?? '';
    this.scenarioAnswer.textContent = scenario.answer;
  }

  private renderToggles(): void {
    const stageIndex = this.store.stage;
    const stage = RAG_STAGES[stageIndex];
    const selections = this.store.toggleSelections[stageIndex] ?? [0];

    this.toggles.replaceChildren();
    const effects: string[] = [];

    stage.toggleGroups.forEach((group, groupIndex) => {
      const row = document.createElement('div');
      row.className = 'toggle-group';

      const label = document.createElement('span');
      label.className = 'toggle-label';
      label.textContent = `${group.label}:`;
      row.append(label);

      const selected = selections[groupIndex] ?? group.defaultIndex;
      const selectedOption = group.options[selected];
      if (selectedOption) effects.push(selectedOption.effect);

      group.options.forEach((option, optionIndex) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = option.label;
        button.classList.toggle('active', optionIndex === selected);
        button.addEventListener('click', () => {
          this.store.setToggle(stageIndex, groupIndex, optionIndex);
          this.renderToggles();
          this.sceneController.setStageToggles(stageIndex, this.store.toggleSelections[stageIndex]);
        });
        row.append(button);
      });

      this.toggles.append(row);
    });

    this.toggleEffect.textContent = effects.join(' ');
    this.sceneController.setStageToggles(stageIndex, selections);
  }

  private renderQuiz(): void {
    const stageIndex = this.store.stage;
    const quiz = STAGE_QUIZZES[stageIndex];
    const chosen = this.store.quizAnswers[stageIndex];

    this.quizBox.replaceChildren();
    const heading = document.createElement('strong');
    heading.textContent = `Quick check: ${quiz.question}`;
    this.quizBox.append(heading);

    quiz.options.forEach((option, optionIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      if (chosen !== undefined) {
        if (optionIndex === chosen) {
          button.classList.add(optionIndex === quiz.correctIndex ? 'correct' : 'incorrect');
        }
      }
      button.addEventListener('click', () => {
        this.store.setQuizAnswer(stageIndex, optionIndex);
        this.renderQuiz();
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

  render(): void {
    const index = this.store.stage;
    const stage = RAG_STAGES[index];

    this.stageTag.textContent = `Stage ${index + 1} of ${projectConfig.stageCount}`;
    this.wingTag.textContent = stage.wingLabel;
    this.wingTag.className = `wing-tag wing-${stage.wing}`;

    const wingNames: Record<string, string> = { overview: 'Whole Library', prep: 'Prep Room', reading: 'Reading Room' };
    if (this.store.wholeLibrary) {
      this.captionWing.textContent = 'Whole Library';
      this.captionWing.className = 'caption-wing wing-overview';
      this.captionStage.textContent = 'Overview';
      this.captionTitle.textContent = 'Explore the Smart Library';
      this.captionQuestion.textContent = 'Drag to orbit · click any station to learn';
    } else {
      this.captionWing.textContent = wingNames[stage.wing] ?? stage.wingLabel;
      this.captionWing.className = `caption-wing wing-${stage.wing}`;
      this.captionStage.textContent = `Stage ${index + 1} of ${projectConfig.stageCount}`;
      this.captionTitle.textContent = stage.title;
      this.captionQuestion.textContent = stage.question;
    }

    this.stageTitle.textContent = stage.title;
    this.stageQuestion.textContent = stage.question;
    this.storyText.textContent = stage.summary;
    this.flowIn.textContent = stage.flow.input;
    this.flowAction.textContent = stage.flow.action;
    this.flowOutput.textContent = stage.flow.output;

    this.termsList.replaceChildren(
      ...stage.terms.map((term) => {
        const li = document.createElement('li');
        li.textContent = term;
        return li;
      })
    );
    this.prosList.replaceChildren(
      ...stage.tradeoffs.pros.map((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        return li;
      })
    );
    this.consList.replaceChildren(
      ...stage.tradeoffs.cons.map((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        return li;
      })
    );

    this.watchoutText.textContent = stage.watchout;

    this.stageNav.querySelectorAll('button').forEach((btn, i) => {
      btn.classList.toggle('active', i === index);
      if (i === index) btn.textContent = String(i + 1);
    });
    this.visitedStages.add(index);
    this.renderStageNavState();
    this.progressFill.style.width = `${((index + 1) / RAG_STAGES.length) * 100}%`;
    this.panel.dataset.wing = stage.wing;
    this.panel.scrollTop = 0;

    this.backButton.disabled = index === 0;
    this.nextButton.disabled = index === RAG_STAGES.length - 1;
    this.scenePrev.disabled = index === 0;
    this.sceneNext.disabled = index === RAG_STAGES.length - 1;
    this.nextButton.textContent = index === 0 ? 'Start the Tour →' : 'Next →';
    this.wholeLibraryButton.classList.toggle('active', this.store.wholeLibrary);

    this.renderTabs();
    this.renderScenario();
    this.renderToggles();
    this.renderQuiz();
    this.renderFailureSelection();

    if (!this.store.wholeLibrary) {
      this.sceneController.setStage(index);
    }
  }
}
