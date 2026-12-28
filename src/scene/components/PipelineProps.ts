import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { removeLabelElements } from '../htmlLabels';

export function box(width: number, height: number, depth: number, color: number): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: 0.68 })
  );
}

export function roundedBox(
  width: number,
  height: number,
  depth: number,
  color: number,
  radius = 0.08,
  roughness = 0.6
): THREE.Mesh {
  return new THREE.Mesh(
    new RoundedBoxGeometry(width, height, depth, 3, Math.min(radius, Math.min(width, height, depth) / 2 - 0.001)),
    new THREE.MeshStandardMaterial({ color, roughness })
  );
}

export function sphere(radius: number, color: number, roughness = 0.7): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    new THREE.MeshStandardMaterial({ color, roughness })
  );
}

/** Dispose geometries, materials, textures, and HTML label elements. */
export function disposeTree(root: THREE.Object3D): void {
  removeLabelElements(root);
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) {
        material.forEach((m) => {
          m.dispose();
          const map = (m as THREE.MeshStandardMaterial).map;
          map?.dispose?.();
        });
      } else if (material) {
        material.dispose();
        const map = (material as THREE.MeshStandardMaterial).map;
        map?.dispose?.();
      }
    }
  });
}
