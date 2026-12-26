import type { Scenario, ScenarioChunk } from '../data/scenarios';
import { JOURNEY_STEPS } from '../data/journey';
import type { JourneyStep } from '../data/journey';

export type OutcomeTone = 'good' | 'warn' | 'bad';

export interface ScenarioOutcome {
  answer: string;
  tone: OutcomeTone;
}

export interface StageFlow {
  input: string;
  action: string;
  output: string;
}

const TOP_K = [3, 6];

function optionId(step: JourneyStep, selections: number[], groupIndex: number): string | undefined {
  const group = step.toggleGroups[groupIndex];
  if (!group) return undefined;
  return group.options[selections[groupIndex] ?? group.defaultIndex]?.id;
}

/** Keeps the In → What happens → Out strip aligned with the selected controls. */
export function getStepFlow(stepId: string, selections: number[] = []): StageFlow {
  const step = JOURNEY_STEPS.find((s) => s.id === stepId);
  if (!step) return { input: '', action: '', output: '' };
  const flow: StageFlow = { ...step.flow };

  switch (step.id) {
    case 'doc-chunks': {
      const size = optionId(step, selections, 0);
      if (size === 'tiny') {
        flow.action = 'Cut into tiny fragments';
        flow.output = 'Context-starved slivers';
      } else if (size === 'huge') {
        flow.action = 'Cut into huge slabs';
        flow.output = 'Mixed-topic mega-chunks';
      }
      break;
    }
    case 'q-search': {
      const mode = optionId(step, selections, 0);
      if (mode === 'dense') {
        flow.action = 'Embed → dense search only';
        flow.output = 'Meaning-near chunks';
      } else if (mode === 'mismatch') {
        flow.action = 'Compare vectors from different models';
        flow.output = 'Meaningless matches';
      }
      break;
    }
    case 'q-rank':
      flow.output = optionId(step, selections, 0) === 'top6' ? 'Top-6 context chunks' : 'Top-3 context chunks';
      break;
    case 'q-answer': {
      const outcome = optionId(step, selections, 0);
      if (outcome === 'missing') flow.output = 'Honest abstention';
      else if (outcome === 'outdated') flow.output = 'Confident answer from stale data';
      break;
    }
  }

  return flow;
}

function baseOutcome(scenario: Scenario): ScenarioOutcome {
  return {
    answer: scenario.answer,
    tone: scenario.answerable ? 'good' : 'warn',
  };
}

/**
 * The cards retrieval would pull out of the cabinet for this scenario and
 * control selection. `aligned` is false when the embedding models mismatch,
 * which makes every match meaningless even if cards are returned.
 */
export function getRetrievedCards(
  scenario: Scenario,
  searchSelections: number[] = [],
  rankSelections: number[] = []
): { cards: ScenarioChunk[]; aligned: boolean } {
  const searchStep = JOURNEY_STEPS.find((s) => s.id === 'q-search');
  const rankStep = JOURNEY_STEPS.find((s) => s.id === 'q-rank');
  const searchMode = searchStep
    ? optionId(searchStep, searchSelections, 0)
    : 'hybrid';
  const k = rankStep ? TOP_K[optionId(rankStep, rankSelections, 0) === 'top6' ? 1 : 0] : TOP_K[0];

  const relevant = scenario.chunks.filter((chunk) => chunk.relevant);
  if (searchMode === 'mismatch') {
    // A mismatched model cannot compare coordinates: surface the nearest
    // cards anyway so the scene can show them failing to align.
    return { cards: scenario.chunks.slice(0, Math.max(k, 2)), aligned: false };
  }
  return { cards: relevant.slice(0, k), aligned: true };
}

/**
 * Keeps the running-example card in step with the active step controls.
 * The card should never claim a confident answer while a control says the
 * current setup can only abstain or produced an unreliable result.
 */
export function getScenarioOutcome(
  scenario: Scenario,
  stepId: string,
  selections: number[] = []
): ScenarioOutcome {
  const step = JOURNEY_STEPS.find((s) => s.id === stepId);
  if (!step) return baseOutcome(scenario);

  switch (step.id) {
    case 'doc-chunks': {
      const size = optionId(step, selections, 0);
      if (size === 'tiny') {
        return {
          answer:
            'Tiny chunks can lose the surrounding context. The answer may be incomplete because a key sentence was split apart.',
          tone: 'warn',
        };
      }
      if (size === 'huge') {
        return {
          answer:
            'Huge chunks mix topics together. The useful detail is harder to find and wastes space in the prompt.',
          tone: 'warn',
        };
      }
      return baseOutcome(scenario);
    }

    case 'q-search': {
      const matching = optionId(step, selections, 0);
      if (matching === 'dense') {
        return {
          answer: scenario.exactIdentifierSensitive
            ? 'Dense-only search can rank an exact identifier too low. The correct chunk may still win, but the result is less reliable.'
            : 'Dense-only search can miss the words the document actually uses. The correct chunk may still win, but the result is less reliable.',
          tone: 'warn',
        };
      }
      if (matching === 'mismatch') {
        return {
          answer:
            'The question and chunks use different embedding models. Their coordinates cannot be compared, so the matches are meaningless.',
          tone: 'bad',
        };
      }
      return baseOutcome(scenario);
    }

    case 'q-rank': {
      if (optionId(step, selections, 0) !== 'top6') return baseOutcome(scenario);
      return {
        answer: `Six chunks add noise and latency. ${
          scenario.answerable
            ? 'The correct chunk may still win, but the result is less reliable.'
            : 'No relevant chunk exists, so the model should still abstain.'
        }`,
        tone: 'warn',
      };
    }

    case 'q-answer': {
      const outcome = optionId(step, selections, 0);
      if (outcome === 'missing') {
        return { answer: "I couldn't find that in the provided docs.", tone: 'warn' };
      }
      if (outcome === 'outdated') {
        return { answer: scenario.outdatedAnswer, tone: 'bad' };
      }
      return baseOutcome(scenario);
    }

    default:
      return baseOutcome(scenario);
  }
}
