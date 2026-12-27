import * as THREE from 'three';

export class LibraryRoom {
  readonly group = new THREE.Group();

  constructor() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 18),
      new THREE.MeshStandardMaterial({ color: 0xf1e9d8, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    this.group.add(floor);

    this.addWingLabel('PART 1 · STORE', -6, 0x0f766e);
    this.addWingLabel('PART 2 · ASK', 6, 0xb45309);

    // The only set dressing kept: a low divider teaching the two wings.
    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 14.5),
      new THREE.MeshStandardMaterial({ color: 0xb47b4a, roughness: 0.7 })
    );
    divider.position.set(0, 0.06, 0);
    divider.castShadow = true;
    divider.receiveShadow = true;
    this.group.add(divider);
  }

  private addWingLabel(text: string, x: number, color: number): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#fffdf7';
    context.strokeStyle = '#e3d7c3';
    context.lineWidth = 4;
    context.roundRect(4, 4, 504, 88, 18);
    context.fill();
    context.stroke();
    context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    context.font = '700 38px system-ui';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 256, 49);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })
    );
    sprite.scale.set(5.2, 1, 1);
    sprite.position.set(x, 4.9, 0);
    this.group.add(sprite);
  }
}
