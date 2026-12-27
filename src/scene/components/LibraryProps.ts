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

export function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  color: number,
  roughness = 0.7
): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 20),
    new THREE.MeshStandardMaterial({ color, roughness })
  );
}

export function sphere(radius: number, color: number, roughness = 0.7): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    new THREE.MeshStandardMaterial({ color, roughness })
  );
}

export function paperStack(x: number, y: number, z: number, count = 4, color = 0xfffdf7): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const sheet = box(0.9, 0.015, 1.15, color);
    sheet.position.set(x + (i % 2) * 0.05 - 0.02, y + i * 0.02, z + (i % 3) * 0.03 - 0.03);
    sheet.rotation.y = (i - count / 2) * 0.03;
    group.add(sheet);
  }
  return group;
}

export function pencil(x: number, y: number, z: number, rotationY = 0): THREE.Group {
  const group = new THREE.Group();
  const body = cylinder(0.03, 0.03, 0.55, 0xeab308, 0.5);
  body.rotation.z = Math.PI / 2;
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.03, 0.09, 10),
    new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.6 })
  );
  tip.rotation.z = -Math.PI / 2;
  tip.position.x = 0.32;
  group.add(body, tip);
  group.position.set(x, y, z);
  group.rotation.y = rotationY;
  return group;
}

export function plant(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const pot = cylinder(0.32 * scale, 0.24 * scale, 0.42 * scale, 0xb45309, 0.8);
  pot.position.y = 0.21 * scale;
  group.add(pot);
  const foliageColors = [0x4d7c0f, 0x65a30d, 0x3f6212];
  for (let i = 0; i < 5; i++) {
    const leaf = sphere(0.24 * scale, foliageColors[i % foliageColors.length], 0.85);
    const angle = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(angle) * 0.16 * scale, (0.6 + (i % 2) * 0.18) * scale, Math.sin(angle) * 0.16 * scale);
    group.add(leaf);
  }
  return group;
}

export function deskLamp(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const base = cylinder(0.16 * scale, 0.2 * scale, 0.06 * scale, 0x57534e, 0.5);
  base.position.y = 0.03 * scale;
  const pole = cylinder(0.025 * scale, 0.025 * scale, 0.9 * scale, 0x57534e, 0.5);
  pole.position.y = 0.5 * scale;
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.28 * scale, 0.3 * scale, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.6, side: THREE.DoubleSide })
  );
  shade.position.y = 1.0 * scale;
  group.add(base, pole, shade);
  return group;
}

export function cardText(
  text: string,
  width = 2.4,
  height = 0.72,
  options: { bg?: string; fg?: string; font?: string; bare?: boolean } = {}
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  if (!context) return new THREE.Sprite();
  if (!options.bare) {
    context.fillStyle = options.bg ?? '#fffdf7';
    context.roundRect(8, 8, 496, 144, 26);
    context.fill();
    context.strokeStyle = '#e3d7c3';
    context.lineWidth = 5;
    context.stroke();
  }
  context.fillStyle = options.fg ?? '#292524';
  context.font = options.font ?? '600 34px system-ui';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 80);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(width, height, 1);
  return sprite;
}

/** Small floating label used for station badges and rank markers. */
export function badgeText(text: string, color = '#0f766e'): THREE.Sprite {
  const sprite = cardText(text, 1.1, 0.55, {
    bg: '#fffdf7',
    fg: color,
    font: '800 44px system-ui',
  });
  return sprite;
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
