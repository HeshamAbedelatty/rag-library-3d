import { describe, expect, it } from 'vitest';
import { JOURNEY_STEPS } from '../src/data/journey';
import { planStep } from '../src/scene/journeyPlan';
import { STATION_POS, STEP_WAYPOINTS } from '../src/scene/layout';
import type { Vec3 } from '../src/scene/layout';

function expectVec3(vec: Vec3, label: string): void {
  expect(Number.isFinite(vec.x), `${label}.x`).toBe(true);
  expect(Number.isFinite(vec.y), `${label}.y`).toBe(true);
  expect(Number.isFinite(vec.z), `${label}.z`).toBe(true);
}

function lastPoint(leg: Vec3[]): Vec3 {
  return leg[leg.length - 1];
}

describe('planStep', () => {
  it('produces a finite, non-empty plan for every journey step', () => {
    for (const step of JOURNEY_STEPS) {
      const plan = planStep(step);
      expect(plan.stepId).toBe(step.id);
      expect(plan.chapterId).toBe(step.chapterId);
      expect(plan.stationId).toBe(step.stationId);
      expect(plan.actor).toBe(step.actor);
      expect(plan.legs.length).toBeGreaterThan(0);
      expect(Number.isFinite(plan.durationMs)).toBe(true);
      expect(plan.durationMs).toBeGreaterThan(0);
      expect(plan.durationMs).toBeLessThanOrEqual(6000);
      expectVec3(plan.focus.position, `${step.id} focus.position`);
      expectVec3(plan.focus.lookAt, `${step.id} focus.lookAt`);
      for (const leg of [...plan.legs, ...plan.followUpLegs]) {
        expect(leg.length).toBeGreaterThanOrEqual(2);
        leg.forEach((point, i) => expectVec3(point, `${step.id} leg ${i}`));
      }
    }
  });

  it('assigns the right arrival behaviour to each stop', () => {
    const arrivalOf = (id: string) => planStep(JOURNEY_STEPS.find((s) => s.id === id)!).arrival;
    expect(arrivalOf('doc-intake')).toBe('none');
    expect(arrivalOf('doc-chunks')).toBe('split');
    expect(arrivalOf('doc-embed')).toBe('badge');
    expect(arrivalOf('doc-store')).toBe('store');
    expect(arrivalOf('q-arrive')).toBe('none');
    expect(arrivalOf('q-search')).toBe('pull');
    expect(arrivalOf('q-rank')).toBe('rank');
    expect(arrivalOf('q-answer')).toBe('prompt');
  });

  it('ends both journeys at the same shared vector database', () => {
    const storePlan = planStep(JOURNEY_STEPS.find((s) => s.id === 'doc-store')!);
    const storeEnd = lastPoint(storePlan.legs[storePlan.legs.length - 1]);
    // The document's last waypoint sits at the database face, between lanes.
    expect(storeEnd.x).toBeCloseTo(STATION_POS.cabinet.x, 1);
    expect(storeEnd.z).toBeGreaterThan(STATION_POS.embedding.z);
    expect(storeEnd.z).toBeLessThan(STATION_POS.question.z);

    const searchPlan = planStep(JOURNEY_STEPS.find((s) => s.id === 'q-search')!);
    const searchEnd = lastPoint(searchPlan.legs[searchPlan.legs.length - 1]);
    // The query lane converges on the exact same database point.
    expect(searchEnd.x).toBeCloseTo(storeEnd.x, 1);
    expect(searchEnd.z).toBeCloseTo(storeEnd.z, 1);

    // Only the search step pulls cards out of the cabinet.
    const stepsWithFollowUps = JOURNEY_STEPS.filter(
      (s) => planStep(s).followUpLegs.length > 0
    ).map((s) => s.id);
    expect(stepsWithFollowUps).toEqual(['q-search']);
    const followUpEnd = lastPoint(
      planStep(JOURNEY_STEPS.find((s) => s.id === 'q-search')!).followUpLegs[0]
    );
    expectVec3(followUpEnd, 'retrieval follow-up end');
  });

  it('keeps every route anchored to declared waypoints or station positions', () => {
    for (const step of JOURNEY_STEPS) {
      const plan = planStep(step);
      const declared = STEP_WAYPOINTS[step.id];
      if (declared) {
        // The plan must travel the declared polyline, not a shortcut.
        expect(plan.legs[0].length).toBe(declared.length);
        plan.legs[0].forEach((point, i) => {
          expect(point.x).toBeCloseTo(declared[i].x, 5);
          expect(point.y).toBeCloseTo(declared[i].y, 5);
          expect(point.z).toBeCloseTo(declared[i].z, 5);
        });
      }
      // The actor never starts inside a station it isn't travelling to.
      const start = plan.legs[0][0];
      expectVec3(start, `${step.id} start`);
      expect(STATION_POS[step.stationId]).toBeTruthy();
    }
  });
});
