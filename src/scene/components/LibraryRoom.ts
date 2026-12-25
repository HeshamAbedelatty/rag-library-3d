import * as THREE from 'three';

export class LibraryRoom {
  readonly group = new THREE.Group();

  constructor() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 14),
      new THREE.MeshStandardMaterial({ color: 0xf1e9d8, roughness: 0.82 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    this.group.add(floor);

    this.addWingLabel('SET UP ONCE', -6, 0x0f766e);
    this.addWingLabel('EVERY TIME YOU ASK', 6, 0xb45309);

    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 13.5),
      new THREE.MeshStandardMaterial({ color: 0xd6b493, roughness: 0.7 })
    );
    divider.position.set(0, 0.06, 0);
    this.group.add(divider);

    this.addShelf(-8.8, -3.8);
    this.addShelf(-8.8, 3.8);
  }

  private addWingLabel(text: string, x: number, color: number): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#ffffff';
    context.roundRect(4, 4, 504, 88, 18);
    context.fill();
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
    sprite.position.set(x, 4.7, 0);
    this.group.add(sprite);
  }

  private addShelf(x: number, z: number): void {
    const wood = new THREE.MeshStandardMaterial({ color: 0xb47b4a, roughness: 0.65 });
    for (const y of [0.45, 1.15, 1.85]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.72), wood);
      shelf.position.set(x, y, z);
      this.group.add(shelf);
    }
    for (let i = 0; i < 7; i++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.62 + (i % 3) * 0.09, 0.52),
        new THREE.MeshStandardMaterial({ color: [0x0f766e, 0xb45309, 0x6d28d9, 0x1d4ed8][i % 4], roughness: 0.7 })
      );
      book.position.set(x - 1.22 + i * 0.39, 0.82 + (i % 2) * 0.7, z);
      book.rotation.z = i % 3 === 0 ? -0.12 : 0;
      this.group.add(book);
    }
  }
}
