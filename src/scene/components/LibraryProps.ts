import * as THREE from 'three';

export function box(width: number, height: number, depth: number, color: number): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: 0.68 })
  );
}

export function cardText(text: string, width = 2.4, height = 0.72): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  if (!context) return new THREE.Sprite();
  context.fillStyle = '#ffffff';
  context.roundRect(8, 8, 496, 144, 20);
  context.fill();
  context.strokeStyle = '#cbd5e1';
  context.lineWidth = 5;
  context.stroke();
  context.fillStyle = '#0f172a';
  context.font = '600 34px system-ui';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 80);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(width, height, 1);
  return sprite;
}
