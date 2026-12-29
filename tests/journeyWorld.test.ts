// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { JOURNEY_STEPS, getStepById } from '../src/data/journey';
import { JourneyWorld } from '../src/scene/world/JourneyWorld';
import * as THREE from 'three';

const FRAME = 1 / 60;
/** Generous ceiling — every leg should settle well under this. */
const MAX_SIM_SECONDS = 10;

/** Play a step and pump the world clock until it settles. Returns sim seconds. */
function playUntilSettled(world: JourneyWorld, stepId: string): number {
  const step = getStepById(stepId);
  if (!step) throw new Error(`Unknown step ${stepId}`);
  let settled = false;
  world.onSettled = () => {
    settled = true;
  };
  world.playStep(step, false);
  let elapsed = 0;
  while (!settled && elapsed < MAX_SIM_SECONDS) {
    world.update(FRAME);
    elapsed += FRAME;
  }
  expect(settled, `${stepId} should settle`).toBe(true);
  return elapsed;
}

describe('JourneyWorld step animation', () => {
  it('settles every journey step within a few seconds of simulated time', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});
    for (const step of JOURNEY_STEPS) {
      const seconds = playUntilSettled(world, step.id);
      expect(seconds, `${step.id} took ${seconds.toFixed(2)}s`).toBeLessThan(8);
    }
  });

  it('starting a new step cancels the previous step’s in-flight animation', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});
    const first = getStepById('doc-chunks');
    const second = getStepById('doc-embed');
    if (!first || !second) throw new Error('Missing steps');

    let firstSettled = false;
    let secondSettled = false;
    world.onSettled = () => {
      firstSettled = true;
    };
    world.playStep(first, false);
    // Let the first animation get going, then interrupt it.
    for (let i = 0; i < 30; i++) world.update(FRAME);
    world.onSettled = () => {
      secondSettled = true;
    };
    world.playStep(second, false);

    let elapsed = 0;
    while (!secondSettled && elapsed < MAX_SIM_SECONDS) {
      world.update(FRAME);
      elapsed += FRAME;
    }
    expect(secondSettled).toBe(true);
    expect(elapsed).toBeLessThan(8);
    // The interrupted step's settle callback must not fire late.
    expect(firstSettled).toBe(false);
  });
});

// The chunking stop gets a dedicated cut → fan → overlap-highlight sequence.
interface ChunkInternals {
  chunkCards: THREE.Group;
  chunkOverlap: THREE.Group;
  bladeMesh: THREE.Mesh | null;
}

function internals(world: JourneyWorld): ChunkInternals {
  return world as unknown as ChunkInternals;
}

describe('chunking-stop animation', () => {
  it('chops the blade, fans the cards out, and lands them on their slots', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});
    const step = getStepById('doc-chunks');
    if (!step) throw new Error('Missing doc-chunks');

    let settled = false;
    world.onSettled = () => {
      settled = true;
    };
    world.playStep(step, false);

    const units = internals(world).chunkCards.children as THREE.Object3D[];
    const blade = internals(world).bladeMesh;
    let sawFan = false;
    let sawChop = false;
    let elapsed = 0;
    while (!settled && elapsed < MAX_SIM_SECONDS) {
      world.update(FRAME);
      elapsed += FRAME;
      for (const unit of units) {
        const home = unit.userData.homePos as THREE.Vector3 | undefined;
        if (home && unit.position.distanceTo(home) > 0.3) sawFan = true;
      }
      if (blade && blade.position.y < 1.45) sawChop = true;
    }

    expect(settled).toBe(true);
    expect(elapsed).toBeLessThan(8);
    expect(sawChop, 'blade should dip during the cut').toBe(true);
    expect(sawFan, 'cards should travel from the pile to their slots').toBe(true);
    // Every card ends exactly on its home slot.
    for (const unit of units) {
      const home = unit.userData.homePos as THREE.Vector3;
      expect(unit.position.distanceTo(home)).toBeLessThan(0.001);
    }
    // Just-right is the default: overlap zones are revealed afterwards.
    expect(internals(world).chunkOverlap.visible).toBe(true);
  });

  it('replays the animation with a clearly different layout per chunk size', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});
    playUntilSettled(world, 'doc-chunks');

    const pump = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) world.update(FRAME);
    };

    // Tiny: twice as many slivers, no overlap highlight.
    world.setSelections({ 'doc-chunks': [0] });
    world.setStepVisual('doc-chunks', false);
    pump(4);
    expect(internals(world).chunkCards.children.length).toBe(8);
    expect(internals(world).chunkOverlap.visible).toBe(false);

    // Huge: two big slabs.
    world.setSelections({ 'doc-chunks': [2] });
    world.setStepVisual('doc-chunks', false);
    pump(4);
    expect(internals(world).chunkCards.children.length).toBe(2);
    expect(internals(world).chunkOverlap.visible).toBe(false);

    // Back to just-right: four overlapping cards + glowing zones.
    world.setSelections({ 'doc-chunks': [1] });
    world.setStepVisual('doc-chunks', false);
    pump(4);
    expect(internals(world).chunkCards.children.length).toBe(4);
    expect(internals(world).chunkOverlap.visible).toBe(true);
  });

  it('hides detail objects in the overview and restores them on exit', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});

    interface OverviewInternals {
      vectorSpace: THREE.Group;
      cabinetRecords: THREE.Group;
    }
    const internals = world as unknown as OverviewInternals;
    const caption = () => internals.vectorSpace.getObjectByName('embed-caption');
    expect(caption()).not.toBeNull();
    expect(internals.vectorSpace.visible).toBe(true);
    expect(caption()!.visible).toBe(true);

    world.setOverview(true);
    expect(internals.vectorSpace.visible).toBe(false);
    expect(caption()!.visible).toBe(false);
    expect(internals.cabinetRecords.visible).toBe(false);

    // The controller calls setOverview(false) then setStepVisual on exit.
    world.setOverview(false);
    world.setStepVisual('doc-store', false);
    expect(internals.vectorSpace.visible).toBe(true);
    expect(caption()!.visible).toBe(true);
    expect(internals.cabinetRecords.visible).toBe(true);
  });

  it('restores the faded VECTOR DB when the overview opens', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});
    // The embedding stop fades the cabinet so it doesn't block the view.
    world.setStepVisual('doc-embed', true);

    const cabinet = world.stationsGroup.children.find(
      (child) => child.userData.stationId === 'cabinet'
    );
    expect(cabinet).toBeTruthy();

    const fadedLabel = (): string | null => {
      let style: string | null = null;
      cabinet!.traverse((object) => {
        if (style !== null) return;
        const el = (object as { isCSS2DObject?: boolean; element?: HTMLElement })
          .element;
        if ((object as { isCSS2DObject?: boolean }).isCSS2DObject && el) {
          style = el.style.opacity;
        }
      });
      return style;
    };

    // Every faded material must return above the fade threshold.
    const fadedMaterials: (THREE.Material & { opacity: number })[] = [];
    cabinet!.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material as THREE.Material & { opacity: number };
      if (material.opacity < 0.5) fadedMaterials.push(material);
    });
    expect(fadedMaterials.length).toBeGreaterThan(0);
    expect(fadedLabel()).toBe('0.15');

    world.setOverview(true);
    for (const material of fadedMaterials) {
      expect(material.opacity).toBeGreaterThan(0.5);
    }
    expect(fadedLabel()).toBe('');
  });

  it('makes the VECTOR DB body see-through at rerank and solid again elsewhere', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});

    const cabinet = world.stationsGroup.children.find(
      (child) => child.userData.stationId === 'cabinet'
    );
    expect(cabinet).toBeTruthy();

    interface CabinetMaterial {
      material: THREE.Material & {
        opacity: number;
        transparent: boolean;
        depthWrite: boolean;
        version: number;
      };
      isRecordCard: boolean;
    }
    const entries: CabinetMaterial[] = [];
    cabinet!.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        entries.push({
          material: object.material as CabinetMaterial['material'],
          isRecordCard: object.userData.cabinetRecordCard === true,
        });
      }
    });
    // Materials that start opaque must recompile (version bump) when the
    // fade flips `transparent`, or the OPAQUE shader define keeps alpha at 1.
    const opaque = entries.filter((e) => !e.material.transparent);
    expect(opaque.length).toBeGreaterThan(0);
    const versions = new Map(
      opaque.map((e) => [e.material, e.material.version])
    );

    world.setStepVisual('q-rank', true);
    for (const { material } of opaque) {
      expect(material.transparent).toBe(true);
      expect(material.opacity).toBeLessThan(0.5);
      expect(material.depthWrite).toBe(false);
      expect(material.version).toBeGreaterThan(versions.get(material)!);
    }

    // Still faded at the answer stop, solid again at a normal stop. Record
    // cards keep `transparent` (applyVectorFocus owns it for relevance
    // dimming) but regain full opacity and depth writes.
    world.setStepVisual('q-answer', true);
    expect(opaque[0].material.transparent).toBe(true);
    world.setStepVisual('doc-store', true);
    for (const { material, isRecordCard } of opaque) {
      if (!isRecordCard) expect(material.transparent).toBe(false);
      expect(material.depthWrite).toBe(true);
      expect(material.opacity).toBeGreaterThan(0.5);
    }
  });

  it('snaps straight to the final layout under reduced motion', () => {
    const world = new JourneyWorld();
    world.setScenario(0);
    world.setSelections({});
    const step = getStepById('doc-chunks');
    if (!step) throw new Error('Missing doc-chunks');

    let settled = false;
    world.onSettled = () => {
      settled = true;
    };
    world.playStep(step, true);

    expect(settled).toBe(true);
    expect(internals(world).chunkOverlap.visible).toBe(true);
    for (const unit of internals(world).chunkCards.children) {
      const home = unit.userData.homePos as THREE.Vector3;
      expect(unit.position.distanceTo(home)).toBeLessThan(0.001);
    }
  });
});
