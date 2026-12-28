import { SCENARIOS } from '../data/scenarios';
import type { Scenario } from '../data/scenarios';
import { JOURNEY_STEPS, getStepById } from '../data/journey';
import { buildEmbedItems } from '../scene/embedSpace';
import type { EmbedMode } from '../scene/embedSpace';
import {
  candidatePool,
  getRankK,
  getRetrievedCards,
  getScenarioOutcome,
  getSearchMode,
  queryVectorNumbers,
} from '../state/scenarioOutcome';

export interface SceneDataInput {
  stepId: string;
  scenarioIndex: number;
  /** toggleSelections keyed by step id (same shape the store keeps). */
  selections: Record<string, number[]>;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function row(title: string, sub?: string): HTMLElement {
  const r = el('div', 'data-row');
  r.append(el('strong', undefined, title));
  if (sub) r.append(el('span', undefined, sub));
  return r;
}

function note(text: string): HTMLElement {
  return el('p', 'data-note', text);
}

function subhead(text: string): HTMLElement {
  return el('p', 'data-sub', text);
}

function empty(text: string): HTMLElement {
  return el('p', 'data-empty', text);
}

/** The chunk-size option id chosen on doc-chunks ('tiny'|'just-right'|'huge'). */
function chunkMode(selections: Record<string, number[]>): EmbedMode {
  const step = getStepById('doc-chunks');
  const group = step?.toggleGroups[0];
  const sel = selections['doc-chunks'] ?? [];
  const id = group?.options[sel[0] ?? group.defaultIndex]?.id;
  return id === 'tiny' || id === 'huge' ? id : 'just-right';
}

function documentMeta(scenario: Scenario): { file: string; source: string; format: string } {
  const ext = scenario.documentLabel.split('.').pop()?.toUpperCase() ?? 'FILE';
  return {
    file: scenario.documentLabel,
    source: scenario.chunks[0]?.source ?? scenario.name,
    format: ext,
  };
}

function renderIntake(scenario: Scenario, out: HTMLElement): void {
  const meta = documentMeta(scenario);
  out.append(
    row(meta.file, 'raw file — unindexed'),
    note('The document plus its source metadata enters the pipeline.')
  );
}

function renderIntakeOut(scenario: Scenario, out: HTMLElement): void {
  const meta = documentMeta(scenario);
  out.append(
    row('document record', meta.file),
    row('source', meta.source),
    row('format', meta.format)
  );
}

function renderChunksIn(scenario: Scenario, out: HTMLElement): void {
  const meta = documentMeta(scenario);
  out.append(row(meta.file, '1 document'), note('Splitting begins.'));
}

function renderChunksOut(
  scenario: Scenario,
  mode: EmbedMode,
  out: HTMLElement
): void {
  const chunks = scenario.chunks;
  if (mode === 'just-right') {
    const bars = el('div', 'chunk-bars');
    chunks.forEach((chunk, i) => {
      const bar = el('div', 'chunk-bar');
      if (i > 0) bar.append(el('div', 'ov'));
      const mid = el('div', 'mid');
      mid.append(el('strong', undefined, chunk.label), el('span', undefined, chunk.blurb));
      bar.append(mid);
      if (i < chunks.length - 1) bar.append(el('div', 'ov'));
      bars.append(bar);
    });
    out.append(bars, el('p', 'chunk-overlap-note', 'amber = overlap text shared with the neighbour'));
    return;
  }
  if (mode === 'tiny') {
    out.append(
      row(`${chunks.length * 2} fragments`, 'tiny slices — context-starved'),
      note('Facts get split apart; “it” loses its referent.')
    );
    return;
  }
  out.append(
    row(`${Math.ceil(chunks.length / 2)} slabs`, 'huge chunks — mixed topics'),
    note('Several sections share one embedding; signal gets diluted.')
  );
}

function renderEmbedIn(scenario: Scenario, mode: EmbedMode, out: HTMLElement): void {
  const n =
    mode === 'tiny'
      ? scenario.chunks.length * 2
      : mode === 'huge'
        ? Math.ceil(scenario.chunks.length / 2)
        : scenario.chunks.length;
  out.append(row(`${n} chunks`, 'text → embedding model'));
}

function renderEmbedOut(scenario: Scenario, mode: EmbedMode, out: HTMLElement): void {
  const items = buildEmbedItems(scenario, mode);
  for (const item of items) {
    out.append(
      row(item.label, `vec ≈ [${item.numbers.join(', ')}] · ${item.cluster}`)
    );
  }
  out.append(note('Coordinates are illustrative, not real model output.'));
}

function renderStoreIn(scenario: Scenario, mode: EmbedMode, out: HTMLElement): void {
  const items = buildEmbedItems(scenario, mode);
  out.append(row(`${items.length} vectors`, 'from the embedding stop'));
}

function renderStoreOut(scenario: Scenario, mode: EmbedMode, out: HTMLElement): void {
  const items = buildEmbedItems(scenario, mode);
  for (const item of items) {
    out.append(row(item.label, `${item.source} · vec + payload`));
  }
  out.append(note('Each record keeps the vector next to the original chunk text.'));
}

function renderQuestionIn(scenario: Scenario, out: HTMLElement): void {
  out.append(row(`“${scenario.question}”`, 'plain-language question'));
}

function scoreRow(label: string, sub: string): HTMLElement {
  return row(label, sub);
}

function renderSearchOut(
  scenario: Scenario,
  selections: Record<string, number[]>,
  out: HTMLElement
): void {
  const searchSel = selections['q-search'] ?? [];
  const mode = getSearchMode(searchSel);
  const pool = candidatePool(scenario, searchSel, selections['q-answer'] ?? []);
  out.append(
    row(`query vec ≈ [${queryVectorNumbers(scenario).join(', ')}]`, 'same model · illustrative')
  );
  out.append(subhead('matches'));
  pool.slice(0, 5).forEach((entry, i) => {
    out.append(
      scoreRow(`${i + 1}. ${entry.chunk.label}`, `score ${entry.score.toFixed(2)}`)
    );
  });
  if (mode === 'mismatch') {
    out.append(
      note('Different embedding models — these scores cannot be compared; every match is meaningless.')
    );
  } else if (mode === 'dense') {
    out.append(
      note(
        scenario.exactIdentifierSensitive
          ? 'Dense-only: paraphrases score well, but exact identifiers can sink.'
          : 'Dense-only: meaning similarity, no keyword boost.'
      )
    );
  } else {
    out.append(note('Hybrid: meaning similarity + keyword match.'));
  }
}

function renderRankOut(
  scenario: Scenario,
  selections: Record<string, number[]>,
  out: HTMLElement
): void {
  const searchSel = selections['q-search'] ?? [];
  const rankSel = selections['q-rank'] ?? [];
  const answerSel = selections['q-answer'] ?? [];
  const k = getRankK(rankSel);
  const pool = candidatePool(scenario, searchSel, answerSel);
  const { cards, aligned } = getRetrievedCards(scenario, searchSel, rankSel, answerSel);
  const rerankById = new Map(pool.map((entry) => [entry.chunk.id, entry.rerank]));
  const keptIds = new Set(cards.map((card) => card.id));

  out.append(subhead('retrieval order'));
  pool.slice(0, 6).forEach((entry, i) => {
    out.append(
      scoreRow(`${i + 1}. ${entry.chunk.label}`, `score ${entry.score.toFixed(2)}`)
    );
  });

  out.append(subhead(`after rerank · top-k = ${k}`));
  if (cards.length === 0) {
    out.append(empty('Nothing cleared the bar — nothing is kept.'));
  } else {
    // Kept chunks in rerank order, each marked relevant or noise.
    const ranked = [...cards].sort(
      (a, b) => (rerankById.get(b.id) ?? 0) - (rerankById.get(a.id) ?? 0)
    );
    ranked.forEach((card, i) => {
      const score = rerankById.get(card.id) ?? 0;
      out.append(
        scoreRow(
          `#${i + 1} ${card.label}`,
          `kept · ${card.relevant ? 'relevant' : 'noise'} · score ${score.toFixed(2)}`
        )
      );
    });
  }
  const cut = pool.length - keptIds.size;
  out.append(
    note(
      aligned
        ? `${cut} candidate${cut === 1 ? '' : 's'} cut — only the top-k continue to the generator.`
        : 'Models mismatch — rerank cannot rescue meaningless scores.'
    )
  );
}

/** The assembled prompt shown on the In side of the answer stop. */
function renderAnswerIn(
  scenario: Scenario,
  selections: Record<string, number[]>,
  out: HTMLElement
): void {
  out.append(row('rules', 'answer only from context · cite [n] · abstain if unsupported'));
  out.append(row(`“${scenario.question}”`, 'user question'));
  const { cards } = getRetrievedCards(
    scenario,
    selections['q-search'] ?? [],
    selections['q-rank'] ?? [],
    selections['q-answer'] ?? []
  );
  out.append(subhead('context · top-k'));
  if (cards.length === 0) {
    out.append(empty('no chunks — the model has nothing to ground on'));
  } else {
    // Same kept chunks as the 3D scene; only relevant ones are citable.
    cards.forEach((card, i) => {
      out.append(
        row(
          `[${i + 1}] ${card.label}`,
          card.relevant ? `${card.blurb} · citable` : `${card.blurb} · noise — not citable`
        )
      );
    });
  }
}

function renderAnswerOut(
  scenario: Scenario,
  stepId: string,
  selections: Record<string, number[]>,
  out: HTMLElement
): void {
  const stepSelections = selections[stepId] ?? [];
  const outcome = getScenarioOutcome(scenario, stepId, stepSelections);
  const step = getStepById(stepId);
  const group = step?.toggleGroups[0];
  const optId = group?.options[stepSelections[0] ?? group.defaultIndex]?.id;
  const label =
    optId === 'missing'
      ? 'abstained — no supporting chunks'
      : optId === 'outdated'
        ? 'outdated index — stale answer'
        : outcome.tone === 'good'
          ? 'grounded · cited'
          : scenario.answerable
            ? 'unreliable result'
            : 'abstained — nothing relevant found';
  out.append(row(outcome.answer, label));
}

/**
 * Fill the In/Out data panel for the current stop. Pure DOM — no WebGL —
 * so it keeps working in the no-WebGL fallback.
 */
export function renderSceneData(root: HTMLElement, input: SceneDataInput): void {
  const scenario = SCENARIOS[input.scenarioIndex] ?? SCENARIOS[0];
  const mode = chunkMode(input.selections);
  const dataIn = root.querySelector<HTMLElement>('#data-in');
  const dataOut = root.querySelector<HTMLElement>('#data-out');
  if (!dataIn || !dataOut) return;
  dataIn.replaceChildren();
  dataOut.replaceChildren();

  const step = JOURNEY_STEPS.find((s) => s.id === input.stepId);
  if (!step) {
    dataIn.append(empty('No data at this stop.'));
    dataOut.append(empty('—'));
    return;
  }

  switch (step.id) {
    case 'doc-intake':
      renderIntake(scenario, dataIn);
      renderIntakeOut(scenario, dataOut);
      break;
    case 'doc-chunks':
      renderChunksIn(scenario, dataIn);
      renderChunksOut(scenario, mode, dataOut);
      break;
    case 'doc-embed':
      renderEmbedIn(scenario, mode, dataIn);
      renderEmbedOut(scenario, mode, dataOut);
      break;
    case 'doc-store':
      renderStoreIn(scenario, mode, dataIn);
      renderStoreOut(scenario, mode, dataOut);
      break;
    case 'q-arrive':
      renderQuestionIn(scenario, dataIn);
      dataOut.append(row('pending query', 'will be embedded at retrieval'));
      break;
    case 'q-search':
      renderQuestionIn(scenario, dataIn);
      dataIn.append(note('embedded with the same model as the chunks'));
      renderSearchOut(scenario, input.selections, dataOut);
      break;
    case 'q-rank':
      renderQuestionIn(scenario, dataIn);
      dataIn.append(note('candidates from the shared vector DB'));
      renderRankOut(scenario, input.selections, dataOut);
      break;
    case 'q-answer':
      renderAnswerIn(scenario, input.selections, dataIn);
      renderAnswerOut(scenario, step.id, input.selections, dataOut);
      break;
    default:
      dataIn.append(empty('—'));
      dataOut.append(empty('—'));
  }

}
