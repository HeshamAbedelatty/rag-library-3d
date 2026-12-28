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

const TOP_K = [2, 4];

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
      flow.output = optionId(step, selections, 0) === 'top4' ? 'Top-4 context chunks' : 'Top-2 context chunks';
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

// ---------------------------------------------------------------------------
// Illustrative retrieval scoring — deterministic stand-ins for real model
// output, shared by the 3D scene, the data panel and the prompt assembly so
// every view shows the same kept chunks.
// ---------------------------------------------------------------------------

export type SearchMode = 'hybrid' | 'dense' | 'mismatch';

export interface ScoredChunk {
  chunk: ScenarioChunk;
  /** Retrieval (search) score. */
  score: number;
  /** Rerank score — mostly relevance, search score as tiebreak. */
  rerank: number;
}

function hash01(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function getSearchMode(searchSelections: number[] = []): SearchMode {
  const step = JOURNEY_STEPS.find((s) => s.id === 'q-search');
  const id = step ? optionId(step, searchSelections, 0) : 'hybrid';
  return id === 'dense' || id === 'mismatch' ? id : 'hybrid';
}

function answerOutcomeId(answerSelections: number[] = []): string | undefined {
  const step = JOURNEY_STEPS.find((s) => s.id === 'q-answer');
  return step ? optionId(step, answerSelections, 0) : undefined;
}

/**
 * The corpus retrieval actually searches. The q-answer "Missing Doc"
 * choice simulates the relevant document never being indexed, so its
 * chunks are absent from retrieval, the panel, the 3D cards and the prompt.
 */
export function retrievalCorpus(
  scenario: Scenario,
  answerSelections: number[] = []
): Scenario {
  if (answerOutcomeId(answerSelections) !== 'missing') return scenario;
  return { ...scenario, chunks: scenario.chunks.filter((chunk) => !chunk.relevant) };
}

export function getRankK(rankSelections: number[] = []): number {
  const step = JOURNEY_STEPS.find((s) => s.id === 'q-rank');
  const id = step ? optionId(step, rankSelections, 0) : 'top2';
  return TOP_K[id === 'top4' ? 1 : 0];
}

/** Illustrative query vector — same model as the chunks, different text. */
export function queryVectorNumbers(scenario: Scenario): number[] {
  return [0, 1, 2, 3].map((i) => {
    const v = (hash01(`${scenario.id}-q${i}`) - 0.5) * 2;
    return Math.round(v * 100) / 100;
  });
}

function keywordBoost(question: string, blurb: string): number {
  const words = question.toLowerCase().match(/[a-z0-9_/]+/g) ?? [];
  const haystack = blurb.toLowerCase();
  let hits = 0;
  for (const word of words) {
    if (word.length > 3 && haystack.includes(word)) hits += 1;
  }
  return Math.min(0.15, hits * 0.05);
}

function clampScore(value: number): number {
  return Math.min(0.99, Math.max(0.05, value));
}

/** One illustrative retrieval score per chunk for the given search mode. */
export function searchScore(
  chunk: ScenarioChunk,
  scenario: Scenario,
  mode: SearchMode
): number {
  if (mode === 'mismatch') return hash01(`${chunk.id}-xm`);
  const base = 0.5 + 0.45 * hash01(chunk.id);
  if (mode === 'dense') {
    const identifierRisk = scenario.exactIdentifierSensitive && chunk.relevant ? -0.12 : 0;
    return clampScore(base + identifierRisk);
  }
  return clampScore(
    base + (chunk.relevant ? 0.18 : 0) + keywordBoost(scenario.question, chunk.blurb)
  );
}

function rerankScore(chunk: ScenarioChunk, retrieval: number): number {
  return 0.45 * retrieval + (chunk.relevant ? 0.5 : 0) + 0.05 * hash01(`${chunk.id}-r`);
}

/** Every chunk scored by the current search mode, best retrieval score first. */
export function candidatePool(
  scenario: Scenario,
  searchSelections: number[] = [],
  answerSelections: number[] = []
): ScoredChunk[] {
  const mode = getSearchMode(searchSelections);
  const corpus = retrievalCorpus(scenario, answerSelections);
  return corpus.chunks
    .map((chunk) => {
      const score = searchScore(chunk, scenario, mode);
      return { chunk, score, rerank: rerankScore(chunk, score) };
    })
    .sort(
      (a, b) =>
        b.score - a.score || Number(b.chunk.relevant) - Number(a.chunk.relevant)
    );
}

/**
 * The cards retrieval + rerank would keep for this scenario and control
 * selection: the top-k chunks by rerank score — relevant ones first, but
 * irrelevant chunks fill remaining slots as noise. `aligned` is false when
 * the embedding models mismatch, which makes every match meaningless even
 * if cards are returned.
 */
export function getRetrievedCards(
  scenario: Scenario,
  searchSelections: number[] = [],
  rankSelections: number[] = [],
  answerSelections: number[] = []
): { cards: ScenarioChunk[]; aligned: boolean } {
  const mode = getSearchMode(searchSelections);
  const k = getRankK(rankSelections);
  const corpus = retrievalCorpus(scenario, answerSelections);

  if (mode === 'mismatch') {
    // A mismatched model cannot compare coordinates: surface arbitrary
    // cards so the scene can show them failing to align.
    return { cards: corpus.chunks.slice(0, Math.max(k, 2)), aligned: false };
  }
  return {
    cards: candidatePool(scenario, searchSelections, answerSelections)
      .sort((a, b) => b.rerank - a.rerank)
      .slice(0, k)
      .map((entry) => entry.chunk),
    aligned: true,
  };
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
      if (optionId(step, selections, 0) !== 'top4') return baseOutcome(scenario);
      return {
        answer: `Four chunks add noise and latency. ${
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
