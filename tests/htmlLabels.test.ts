// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { JOURNEY_STEPS } from '../src/data/journey';
import { JourneyWorld } from '../src/scene/world/JourneyWorld';

/**
 * CSS2D labels are DOM elements managed by CSS2DRenderer. Rebuilding scene
 * subtrees (scenario swap, chunk-mode change, step change, Overview) must
 * remove the old elements — a leak leaves labels stuck on screen.
 */
describe('HTML label lifecycle', () => {
  it('does not accumulate label elements across rebuilds', () => {
    const world = new JourneyWorld();
    const scene = new THREE.Scene();
    scene.add(world.group);
    const camera = new THREE.PerspectiveCamera(50, 4 / 3, 0.1, 100);
    camera.position.set(0, 13, 17);
    camera.lookAt(0, 1, -1);
    camera.updateMatrixWorld();

    const renderer = new CSS2DRenderer();
    renderer.setSize(800, 600);
    document.body.appendChild(renderer.domElement);

    const render = () => renderer.render(scene, camera);
    /** Elements the renderer currently shows (not display:none). */
    const visibleLabels = () =>
      [...renderer.domElement.querySelectorAll<HTMLElement>('.hl')].filter(
        (el) => el.style.display !== 'none'
      ).length;
    const allLabels = () => renderer.domElement.querySelectorAll('.hl').length;

    const returnToBaseline = () => {
      world.setScenario(0);
      world.setSelections({});
      world.setOverview(false);
      world.setStepVisual('doc-intake', true);
      render();
    };

    // Hammer every rebuild path: scenarios × chunk modes × steps × overview.
    const cycle = () => {
      for (const scenario of [1, 2, 0, 1]) {
        world.setScenario(scenario);
        const selectionSets: Record<string, number[]>[] = [
          {},
          { 'doc-chunks': [0] }, // tiny
          { 'doc-chunks': [2] }, // huge
          { 'doc-chunks': [1] }, // just-right
        ];
        for (const selections of selectionSets) {
          world.setSelections(selections);
          for (const step of JOURNEY_STEPS) {
            world.setStepVisual(step.id, true);
            world.setOverview(false);
            render();
            world.setOverview(true);
            render();
          }
        }
      }
    };

    returnToBaseline();
    const baselineVisible = visibleLabels();
    expect(baselineVisible).toBeGreaterThan(0);

    cycle();
    returnToBaseline();
    const afterFirst = allLabels();
    // Same state as baseline: the visible label set must be identical —
    // anything extra is a leaked element stuck on screen.
    expect(visibleLabels()).toBe(baselineVisible);

    // A second identical cycle must not grow the DOM at all.
    cycle();
    returnToBaseline();
    expect(allLabels()).toBe(afterFirst);

    renderer.domElement.remove();
  });
});
