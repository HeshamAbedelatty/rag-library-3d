import * as THREE from 'three';
import { cylinder, plant, deskLamp } from './LibraryProps';

const BOOK_COLORS = [0x0f766e, 0xb45309, 0x6d28d9, 0x1d4ed8, 0x9a3412, 0x57534e];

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

    const rug = cylinder(4.2, 4.2, 0.04, 0xd8b48f, 0.95);
    rug.scale.z = 0.55;
    rug.position.set(0, 0.0, 0);
    rug.receiveShadow = true;
    this.group.add(rug);

    this.addWingLabel('SET UP ONCE', -6, 0x0f766e);
    this.addWingLabel('EVERY TIME YOU ASK', 6, 0xb45309);

    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 14.5),
      new THREE.MeshStandardMaterial({ color: 0xb47b4a, roughness: 0.7 })
    );
    divider.position.set(0, 0.06, 0);
    divider.castShadow = true;
    divider.receiveShadow = true;
    this.group.add(divider);

    this.addShelf(-9.5, -4.5);
    this.addShelf(-9.5, 0.5);
    this.addShelf(-9.5, 5.0);
    this.addShelf(9.5, -4.5);
    this.addShelf(9.5, 0.5);
    this.addShelf(9.5, 5.0);

    const cornerPlant = plant(1.4);
    cornerPlant.position.set(-11.5, 0, -6.5);
    this.group.add(cornerPlant);

    const readingPlant = plant(1.1);
    readingPlant.position.set(11.8, 0, 6.8);
    this.group.add(readingPlant);

    const lamp = deskLamp(1.6);
    lamp.position.set(11.2, 0, -6.2);
    this.group.add(lamp);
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

  private addShelf(x: number, z: number): void {
    const wood = new THREE.MeshStandardMaterial({ color: 0xb47b4a, roughness: 0.65 });
    const unit = new THREE.Group();
    for (const y of [0.45, 1.2, 1.95]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.85), wood);
      shelf.position.set(0, y, 0);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      unit.add(shelf);
    }
    for (const sx of [-1.45, 1.45]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.85), wood);
      side.position.set(sx, 1.2, 0);
      side.castShadow = true;
      unit.add(side);
    }
    const bookCount = 9;
    for (let i = 0; i < bookCount; i++) {
      const leaning = i === bookCount - 2;
      const height = 0.55 + ((i * 37) % 5) * 0.09;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, height, 0.6),
        new THREE.MeshStandardMaterial({ color: BOOK_COLORS[i % BOOK_COLORS.length], roughness: 0.7 })
      );
      book.position.set(-1.3 + i * 0.33, 0.45 + height / 2, 0);
      if (leaning) book.rotation.z = -0.28;
      book.castShadow = true;
      unit.add(book);
    }
    unit.position.set(x, 0, z);
    this.group.add(unit);
  }
}
