// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../src/data/scenarios';
import { buildEmbedItems } from '../src/scene/embedSpace';
import { candidatePool, getRetrievedCards } from '../src/state/scenarioOutcome';
import { renderSceneData } from '../src/ui/sceneData';

function panel(): HTMLElement {
  document.body.innerHTML = `
    <aside id="scene-data">
      <div id="data-in"></div>
      <div id="data-out"></div>
    </aside>`;
  return document.getElementById('scene-data')!;
}

const MODE_IDS = ['tiny', 'just-right', 'huge'] as const;

/** Selections record with doc-chunks set to the given option index. */
function selectionsFor(modeIndex: number): Record<string, number[]> {
  return { 'doc-chunks': [modeIndex] };
}

describe('sceneData In/Out agreement', () => {
  it('doc-embed In count, Out rows and 3D points agree for every scenario and chunk size', () => {
    for (const scenario of SCENARIOS) {
      for (let modeIndex = 0; modeIndex < MODE_IDS.length; modeIndex++) {
        const mode = MODE_IDS[modeIndex];
        const root = panel();
        renderSceneData(root, {
          stepId: 'doc-embed',
          scenarioIndex: SCENARIOS.indexOf(scenario),
          selections: selectionsFor(modeIndex),
        });

        const inText = document.getElementById('data-in')!.textContent ?? '';
        const inCount = Number(inText.match(/(\d+) chunks/)?.[1]);
        const outRows = document.querySelectorAll('#data-out .data-row').length;
        const pointCount = buildEmbedItems(scenario, mode).length;

        expect(inCount, `${scenario.id}/${mode}`).toBe(pointCount);
        expect(outRows, `${scenario.id}/${mode}`).toBe(pointCount);
      }
    }
  });

  it('doc-store lists one record per vector for every scenario and chunk size', () => {
    for (const scenario of SCENARIOS) {
      for (let modeIndex = 0; modeIndex < MODE_IDS.length; modeIndex++) {
        const mode = MODE_IDS[modeIndex];
        const root = panel();
        renderSceneData(root, {
          stepId: 'doc-store',
          scenarioIndex: SCENARIOS.indexOf(scenario),
          selections: selectionsFor(modeIndex),
        });

        const inText = document.getElementById('data-in')!.textContent ?? '';
        const inCount = Number(inText.match(/(\d+) vectors/)?.[1]);
        const outRows = document.querySelectorAll('#data-out .data-row').length;
        const pointCount = buildEmbedItems(scenario, mode).length;

        expect(inCount, `${scenario.id}/${mode}`).toBe(pointCount);
        expect(outRows, `${scenario.id}/${mode}`).toBe(pointCount);
      }
    }
  });
});

describe('sceneData query stops', () => {
  const keptRows = () =>
    Array.from(document.querySelectorAll<HTMLElement>('#data-out .data-row'))
      .map((r) => r.textContent ?? '');

  it('q-rank offers k=2 and k=4 and keeps exactly top-k by score', () => {
    const scenario = SCENARIOS[0];
    for (const [sel, k] of [[0, 2], [1, 4]] as const) {
      const root = panel();
      renderSceneData(root, {
        stepId: 'q-rank',
        scenarioIndex: 0,
        selections: { 'q-rank': [sel] },
      });
      const out = document.getElementById('data-out')!.textContent ?? '';
      expect(out).toContain(`top-k = ${k}`);
      const kept = keptRows().filter((t) => t.includes('kept ·'));
      expect(kept).toHaveLength(k);
      // Panel kept set == 3D tray set == getRetrievedCards.
      const { cards } = getRetrievedCards(scenario, [], [sel]);
      expect(cards).toHaveLength(k);
      for (const card of cards) {
        expect(kept.some((t) => t.includes(card.label))).toBe(true);
      }
      // Irrelevant kept chunks are marked noise; cut = total - kept.
      const noise = kept.filter((t) => t.includes('noise'));
      expect(noise.length + kept.filter((t) => t.includes('relevant ·')).length).toBe(k);
      expect(out).toContain(`${scenario.chunks.length - k} candidates cut`);
    }
  });

  it('q-answer prompt uses the same kept chunks and cites only relevant ones', () => {
    const scenario = SCENARIOS[0];
    const root = panel();
    renderSceneData(root, {
      stepId: 'q-answer',
      scenarioIndex: 0,
      selections: { 'q-rank': [1] }, // k=4 → all chunks kept
    });
    const { cards } = getRetrievedCards(scenario, [], [1]);
    const inRows = Array.from(
      document.querySelectorAll<HTMLElement>('#data-in .data-row')
    ).map((r) => r.textContent ?? '');
    // Every kept chunk appears in the prompt context.
    for (const card of cards) {
      expect(inRows.some((t) => t.includes(card.label))).toBe(true);
    }
    // Only relevant chunks are marked citable ('· citable' vs 'not citable').
    const citable = inRows.filter((t) => t.includes('· citable'));
    const relevantCount = cards.filter((c) => c.relevant).length;
    expect(citable).toHaveLength(relevantCount);
    expect(inRows.some((t) => t.includes('not citable'))).toBe(cards.length > relevantCount);
  });

  it('unanswerable scenario keeps noise chunks but still abstains', () => {
    const scenario = SCENARIOS[2]; // webhook-retry: nothing relevant
    const root = panel();
    renderSceneData(root, {
      stepId: 'q-answer',
      scenarioIndex: 2,
      selections: {},
    });
    const { cards } = getRetrievedCards(scenario, [], []);
    // Chunks were kept (noise fills the top-k) yet the outcome abstains.
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => !c.relevant)).toBe(true);
    const out = document.getElementById('data-out')!.textContent ?? '';
    expect(out.toLowerCase()).toContain("couldn't find that in the provided docs");
  });

  it('Missing Doc removes every relevant chunk from retrieval, panel and prompt — all scenarios', () => {
    for (const [index, scenario] of SCENARIOS.entries()) {
      const relevant = scenario.chunks.filter((c) => c.relevant);
      const root = panel();
      renderSceneData(root, {
        stepId: 'q-answer',
        scenarioIndex: index,
        selections: { 'q-answer': [1] }, // Missing Doc
      });

      // Retrieval keeps only noise — the relevant chunk is gone entirely.
      const { cards } = getRetrievedCards(scenario, [], [], [1]);
      expect(cards.every((c) => !c.relevant), scenario.id).toBe(true);
      for (const chunk of relevant) {
        expect(cards.some((c) => c.id === chunk.id), `${scenario.id}/${chunk.id}`).toBe(false);
      }

      // The prompt context shows no citable chunk and no relevant label.
      const inText = document.getElementById('data-in')!.textContent ?? '';
      expect(inText, scenario.id).not.toContain('· citable');
      for (const chunk of relevant) {
        expect(inText, `${scenario.id}/${chunk.label}`).not.toContain(chunk.label);
      }

      // The outcome abstains and the panel uses plain wording, not raw tones.
      const outText = document.getElementById('data-out')!.textContent ?? '';
      expect(outText.toLowerCase(), scenario.id).toContain('abstain');
      expect(outText, scenario.id).not.toContain('warn');
      expect(outText, scenario.id).not.toContain('bad');
    }
  });

  it('hybrid search ranks the relevant chunk clearly first for every answerable scenario', () => {
    for (const scenario of SCENARIOS) {
      const relevantEntries = candidatePool(scenario, [0]).filter((e) => e.chunk.relevant);
      if (relevantEntries.length === 0) continue;
      const pool = candidatePool(scenario, [0]);
      expect(pool[0].chunk.relevant, scenario.id).toBe(true);
      const bestRelevant = Math.max(...relevantEntries.map((e) => e.score));
      const bestNoise = Math.max(
        ...pool.filter((e) => !e.chunk.relevant).map((e) => e.score)
      );
      expect(bestRelevant - bestNoise, scenario.id).toBeGreaterThan(0.03);
    }
  });
});
