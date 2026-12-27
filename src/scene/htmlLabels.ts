import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type * as THREE from 'three';

/**
 * Screen-space HTML label rendered by CSS2DRenderer. Unlike text sprites,
 * the font size is real pixels — readable at any camera distance. The
 * element is removed from the DOM automatically when the object leaves
 * the scene graph.
 */
export function htmlLabel(text: string, className = 'hl'): CSS2DObject {
  const element = document.createElement('div');
  element.className = `hl ${className}`.trim();
  element.textContent = text;
  return new CSS2DObject(element);
}

function isCss2d(object: THREE.Object3D): object is CSS2DObject {
  return (object as { isCSS2DObject?: boolean }).isCSS2DObject === true;
}

/**
 * Remove the DOM element of every CSS2DObject inside `root`.
 *
 * CSS2DObject only cleans up its element when the label object itself is
 * detached — removing or clearing a plain parent Group leaves nested label
 * elements stuck in the DOM. Call this whenever a subtree is disposed or
 * rebuilt.
 */
export function removeLabelElements(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (isCss2d(object)) object.element.remove();
  });
}
