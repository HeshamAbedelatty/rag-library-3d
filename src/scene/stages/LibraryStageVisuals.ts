import * as THREE from 'three';
import { box, cardText, cylinder, deskLamp, paperStack, pencil, plant, roundedBox, sphere } from '../components/LibraryProps';

export const CAMERA_POSES: [THREE.Vector3, THREE.Vector3][] = [
  [new THREE.Vector3(12, 9, 20), new THREE.Vector3(0, 1.5, 0)],
  [new THREE.Vector3(-7, 5, 10), new THREE.Vector3(-6, 1.2, -2)],
  [new THREE.Vector3(-6, 7, 13), new THREE.Vector3(-5.5, 1.5, 0)],
  [new THREE.Vector3(-7, 5, 11), new THREE.Vector3(-6, 1.6, 2)],
  [new THREE.Vector3(7, 5.5, 11), new THREE.Vector3(5.5, 1.5, 0)],
  [new THREE.Vector3(8, 5.5, 11), new THREE.Vector3(6.5, 1.5, 2)],
];

const FAILURE_POSITIONS: Record<string, THREE.Vector3> = {
  'card-cutting': new THREE.Vector3(-6, 0.08, -2),
  'topic-map': new THREE.Vector3(-5.5, 0.08, -1),
  librarian: new THREE.Vector3(5.5, 0.08, 0),
  'writer-desk': new THREE.Vector3(6.5, 0.08, 2),
};

type AnimMode = 'bob' | 'pulse' | 'wave' | 'spin' | 'light';

interface Animatable {
  stage: number;
  obj: THREE.Object3D;
  mode: AnimMode;
  amp: number;
  speed: number;
  basePos: THREE.Vector3;
  baseScale: THREE.Vector3;
  baseRotY: number;
  baseRotZ: number;
  baseIntensity: number;
}

export class LibraryStageVisuals {
  readonly group = new THREE.Group();
  private readonly stages: THREE.Group[] = [];
  private readonly failureRing: THREE.Mesh;
  private readonly animatables: Animatable[] = [];

  // Dynamic toggle groups per stage
  private stage0MemoryHighlight!: THREE.Mesh;
  private stage0LibraryHighlight!: THREE.Mesh;

  private stage1Variants: THREE.Group[] = [];

  private stage2Bridge!: THREE.Mesh;
  private stage2SynonymLabel!: THREE.Sprite;

  private stage3ContentsGroup!: THREE.Group;
  private stage3ShortcutsGroup!: THREE.Group;

  private stage4ExtraCards: THREE.Mesh[] = [];
  private stage4HybridBadge!: THREE.Sprite;

  private stage5GoodAnswer!: THREE.Sprite;
  private stage5MissingAnswer!: THREE.Sprite;
  private stage5OutdatedAnswer!: THREE.Sprite;
  private stage5Citations!: THREE.Group;

  constructor() {
    for (let i = 0; i < 6; i++) {
      const stage = new THREE.Group();
      stage.visible = i === 0;
      this.stages.push(stage);
      this.group.add(stage);
    }

    this.failureRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.1, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x7f1d1d, emissiveIntensity: 0.4 })
    );
    this.failureRing.rotation.x = Math.PI / 2;
    this.failureRing.visible = false;
    this.group.add(this.failureRing);

    this.buildBigPicture();
    this.buildCardCutting();
    this.buildTopicMap();
    this.buildCatalog();
    this.buildLibrarian();
    this.buildWriter();
  }

  setStage(index: number): void {
    this.stages.forEach((stage, i) => {
      stage.visible = index === -1 ? true : i === index;
    });
  }

  private animateProp(stage: number, obj: THREE.Object3D, mode: AnimMode, amp: number, speed: number): void {
    this.animatables.push({
      stage,
      obj,
      mode,
      amp,
      speed,
      basePos: obj.position.clone(),
      baseScale: obj.scale.clone(),
      baseRotY: obj.rotation.y,
      baseRotZ: obj.rotation.z,
      baseIntensity: obj instanceof THREE.Light ? obj.intensity : 0,
    });
  }

  update(time: number): void {
    for (const a of this.animatables) {
      if (!this.stages[a.stage]?.visible) continue;
      const s = Math.sin(time * a.speed);
      if (a.mode === 'bob') {
        a.obj.position.y = a.basePos.y + s * a.amp;
      } else if (a.mode === 'pulse') {
        const k = 1 + s * a.amp;
        a.obj.scale.set(a.baseScale.x * k, a.baseScale.y * k, a.baseScale.z * k);
      } else if (a.mode === 'wave') {
        a.obj.rotation.z = a.baseRotZ + s * a.amp;
      } else if (a.mode === 'spin') {
        a.obj.rotation.y = a.baseRotY + time * a.speed;
      } else if (a.mode === 'light' && a.obj instanceof THREE.Light) {
        a.obj.intensity = a.baseIntensity + s * a.amp;
      }
    }
    if (this.failureRing.visible) {
      const pulse = 1 + Math.sin(time * 4) * 0.06;
      this.failureRing.scale.set(pulse, pulse, 1);
    }
  }

  setFailureHighlight(partId: string | null): void {
    if (!partId || !FAILURE_POSITIONS[partId]) {
      this.failureRing.visible = false;
      return;
    }
    this.failureRing.position.copy(FAILURE_POSITIONS[partId]);
    this.failureRing.visible = true;
  }

  applyToggles(stageIndex: number, selections: number[]): void {
    const primary = selections[0] ?? 0;
    const secondary = selections[1] ?? 0;

    if (stageIndex === 0) {
      this.stage0MemoryHighlight.visible = primary === 0;
      this.stage0LibraryHighlight.visible = primary === 1;
    } else if (stageIndex === 1) {
      this.stage1Variants.forEach((variant, i) => {
        variant.visible = i === primary;
      });
    } else if (stageIndex === 2) {
      const showSynonym = primary === 1;
      this.stage2Bridge.visible = showSynonym;
      this.stage2SynonymLabel.visible = showSynonym;
    } else if (stageIndex === 3) {
      this.stage3ContentsGroup.visible = primary === 0;
      this.stage3ShortcutsGroup.visible = primary === 1;
    } else if (stageIndex === 4) {
      const showSix = primary === 1;
      this.stage4ExtraCards.forEach((card) => {
        card.visible = showSix;
      });
      this.stage4HybridBadge.visible = secondary === 1;
    } else if (stageIndex === 5) {
      this.stage5GoodAnswer.visible = primary === 0;
      this.stage5Citations.visible = primary === 0;
      this.stage5MissingAnswer.visible = primary === 1;
      this.stage5OutdatedAnswer.visible = primary === 2;
    }
  }

  private desk(group: THREE.Group, x: number, z: number, color = 0xd6b493, partId = 'desk'): void {
    const top = roundedBox(4.2, 0.18, 2.2, color, 0.06, 0.55);
    top.position.set(x, 1.05, z);
    top.userData.partId = partId;
    group.add(top);
    const modesty = box(3.6, 0.7, 0.1, 0x8a5a37);
    modesty.position.set(x, 0.62, z - 1.0);
    group.add(modesty);
    for (const dx of [-1.7, 1.7]) {
      const leg = box(0.18, 1, 0.18, 0x8a5a37);
      leg.position.set(x + dx, 0.5, z);
      group.add(leg);
    }
  }

  private buildBigPicture(): void {
    const g = this.stages[0];
    g.userData.partId = 'smart-library';

    this.desk(g, -5, 0, 0xf59e0b, 'smart-library');
    const memory = cardText('Memory-only LLM');
    memory.position.set(-5, 2.1, 0);
    g.add(memory);
    this.animateProp(0, memory, 'bob', 0.09, 1.4);
    this.stage0MemoryHighlight = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b })
    );
    this.stage0MemoryHighlight.rotation.x = Math.PI / 2;
    this.stage0MemoryHighlight.position.set(-5, 0.06, 0);
    this.stage0MemoryHighlight.visible = false;
    g.add(this.stage0MemoryHighlight);
    this.animateProp(0, this.stage0MemoryHighlight, 'pulse', 0.05, 2);

    this.desk(g, 5, 0, 0x1d4ed8, 'smart-library');
    const lookup = cardText('Retrieve top-3 → generate');
    lookup.position.set(5, 2.1, 0);
    g.add(lookup);
    this.animateProp(0, lookup, 'bob', 0.09, 1.1);
    this.stage0LibraryHighlight = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8 })
    );
    this.stage0LibraryHighlight.rotation.x = Math.PI / 2;
    this.stage0LibraryHighlight.position.set(5, 0.06, 0);
    g.add(this.stage0LibraryHighlight);
    this.animateProp(0, this.stage0LibraryHighlight, 'pulse', 0.05, 2);

    const cart = roundedBox(1.6, 0.9, 1.0, 0xb47b4a, 0.06);
    cart.position.set(0, 0.55, -3.2);
    g.add(cart);
    for (const dx of [-0.6, 0.6]) {
      const wheel = cylinder(0.12, 0.12, 0.06, 0x44403c);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(dx, 0.12, -2.85);
      g.add(wheel);
    }
    for (let i = 0; i < 3; i++) {
      const stack = paperStack(0, 1.0 + i * 0.02, -3.2, 2);
      stack.children.forEach((child) => {
        child.position.x += -0.3 + i * 0.3;
        child.position.z += -0.15 + i * 0.15;
      });
      g.add(stack);
    }

    const cornerPlant = plant(1.2);
    cornerPlant.position.set(-8.5, 0, -3.5);
    g.add(cornerPlant);

    const stationLabel = cardText('RAG Pipeline — Overview', 3.8, 0.85);
    stationLabel.position.set(0, 5.6, 0);
    g.add(stationLabel);
    this.animateProp(0, stationLabel, 'bob', 0.05, 1.1);
  }

  private buildCardCutting(): void {
    const g = this.stages[1];
    g.userData.partId = 'card-cutting';
    this.desk(g, -6, -2, 0xd6b493, 'card-cutting');

    const inputStack = paperStack(-7.6, 1.14, -2.4, 6);
    g.add(inputStack);

    const cutterBase = roundedBox(1.3, 0.18, 1.1, 0x78716c, 0.05);
    cutterBase.position.set(-7.3, 1.32, -2);
    g.add(cutterBase);
    const cutterBlade = roundedBox(1.1, 0.3, 0.9, 0x94a3b8, 0.04, 0.35);
    cutterBlade.position.set(-7.3, 1.55, -2);
    cutterBlade.rotation.z = 0.12;
    g.add(cutterBlade);
    const cutterHandle = cylinder(0.05, 0.05, 0.5, 0x44403c);
    cutterHandle.rotation.z = Math.PI / 2;
    cutterHandle.position.set(-7.3, 1.85, -2);
    g.add(cutterHandle);

    // Variant 0: Too Tiny
    const tinyGroup = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const strip = roundedBox(0.26, 0.05, 0.9, 0xfef3c7, 0.015);
      strip.position.set(-6.1 + i * 0.34, 1.22, -2);
      strip.rotation.y = (i % 3 - 1) * 0.08;
      tinyGroup.add(strip);
    }
    tinyGroup.visible = false;
    this.stage1Variants.push(tinyGroup);
    g.add(tinyGroup);
    tinyGroup.children.forEach((child, i) => this.animateProp(1, child, 'bob', 0.02, 1.6 + i * 0.2));

    // Variant 1: Just Right (Overlap)
    const rightGroup = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const card = roundedBox(0.72, 0.06, 1.05, i % 2 === 0 ? 0xfef3c7 : 0xf0fdfa, 0.02);
      card.position.set(-5.8 + i * 0.68, 1.24, -2);
      card.rotation.y = (i - 2) * 0.05;
      rightGroup.add(card);
      if (i < 4) {
        const ribbon = roundedBox(0.26, 0.04, 0.35, 0x0f766e, 0.015);
        ribbon.position.set(-5.46 + i * 0.68, 1.3, -2);
        rightGroup.add(ribbon);
      }
    }
    this.stage1Variants.push(rightGroup);
    g.add(rightGroup);
    rightGroup.children.forEach((child, i) => this.animateProp(1, child, 'bob', 0.03, 1.4 + i * 0.25));

    // Variant 2: Too Big
    const bigGroup = new THREE.Group();
    for (let i = 0; i < 2; i++) {
      const slab = roundedBox(1.55, 0.14, 1.4, 0xfde68a, 0.05);
      slab.position.set(-5.6 + i * 1.7, 1.27, -2);
      bigGroup.add(slab);
    }
    bigGroup.visible = false;
    this.stage1Variants.push(bigGroup);
    g.add(bigGroup);
    bigGroup.children.forEach((child, i) => this.animateProp(1, child, 'bob', 0.025, 1.3 + i * 0.3));

    const pencilProp = pencil(-4.4, 1.16, -2.6, 0.5);
    g.add(pencilProp);

    const stationLabel = cardText('✂️ Chunking — Offline', 3.8, 0.85);
    stationLabel.position.set(-6, 3.9, -2);
    g.add(stationLabel);
    this.animateProp(1, stationLabel, 'bob', 0.05, 1.3);
  }

  private buildTopicMap(): void {
    const g = this.stages[2];
    g.userData.partId = 'topic-map';

    const grid = new THREE.GridHelper(8, 8, 0xd9cdb8, 0xeadfc9);
    grid.position.set(-6, 0.12, -2);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.6;
    g.add(grid);

    const colors = [0x0f766e, 0x14b8a6, 0x6366f1, 0xf59e0b];
    const dotPositions: THREE.Vector3[] = [];
    const dots: THREE.Mesh[] = [];
    for (let i = 0; i < 18; i++) {
      const dot = sphere(0.14, colors[i % colors.length], 0.45);
      dot.position.set(
        -7 + (i % 6) * 0.8 + (i % 3) * 0.16,
        0.42 + (i % 4) * 0.55,
        -2 + Math.floor(i / 6) * 1.1
      );
      dotPositions.push(dot.position.clone());
      dots.push(dot);
      g.add(dot);
      this.animateProp(2, dot, 'pulse', 0.16, 1.2 + (i % 5) * 0.35);
    }
    for (let i = 0; i < dotPositions.length; i++) {
      for (let j = i + 1; j < dotPositions.length; j++) {
        if (dotPositions[i].distanceTo(dotPositions[j]) < 0.95) {
          const a = dotPositions[i];
          const b = dotPositions[j];
          const mid = a.clone().add(b).multiplyScalar(0.5);
          const len = a.distanceTo(b);
          const link = box(0.03, 0.03, len, 0xcbb89a);
          link.position.copy(mid);
          link.lookAt(b.x, b.y, b.z);
          link.rotateX(Math.PI / 2);
          g.add(link);
        }
      }
    }

    const lens = roundedBox(0.18, 2.8, 2.8, 0x67e8f9, 0.05);
    lens.position.set(-6, 2.4, -2);
    g.add(lens);
    this.animateProp(2, lens, 'spin', 0.25, 0.4);

    this.stage2Bridge = roundedBox(1.5, 0.08, 0.12, 0x0f766e, 0.03);
    this.stage2Bridge.position.set(-4.8, 2.5, -0.5);
    g.add(this.stage2Bridge);

    this.stage2SynonymLabel = cardText('rate limit ≈ throttling', 2.6, 0.65);
    this.stage2SynonymLabel.position.set(-4.8, 3.2, -0.5);
    g.add(this.stage2SynonymLabel);
    this.animateProp(2, this.stage2SynonymLabel, 'bob', 0.07, 1.6);

    const stationLabel = cardText('🧭 Embedding Space — Offline', 3.6, 0.85);
    stationLabel.position.set(-6, 5.0, -2);
    g.add(stationLabel);
    this.animateProp(2, stationLabel, 'bob', 0.05, 1.2);
  }

  private buildCatalog(): void {
    const g = this.stages[3];
    g.userData.partId = 'card-catalog';

    const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3f, roughness: 0.6 });
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 1.5), wood);
    cabinet.position.set(-6, 1.7, 2);
    g.add(cabinet);
    const top = roundedBox(4.4, 0.18, 1.7, 0xb47b4a, 0.05);
    top.position.set(-6, 3.45, 2);
    g.add(top);
    for (let i = 0; i < 3; i++) {
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(3.7, 0.72, 0.1),
        new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.35,
          roughness: 0.1,
          metalness: 0,
        })
      );
      glass.position.set(-6, 0.95 + i * 0.9, 2.82);
      g.add(glass);
      const cardRow = box(3.4, 0.5, 0.06, i === 1 ? 0xfef3c7 : 0xfffdf7);
      cardRow.position.set(-6, 0.95 + i * 0.9, 2.78);
      g.add(cardRow);
      for (let c = 0; c < 5; c++) {
        const dot = sphere(0.05, [0x0f766e, 0xb45309, 0x6d28d9][c % 3], 0.5);
        dot.position.set(-7.3 + c * 0.65, 0.95 + i * 0.9 + 0.18, 2.76);
        g.add(dot);
        this.animateProp(3, dot, 'pulse', 0.25, 1.5 + c * 0.4 + i);
      }
      const handle = cylinder(0.04, 0.04, 0.5, 0x57534e, 0.4);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(-6, 0.95 + i * 0.9, 2.9);
      g.add(handle);
    }

    this.stage3ContentsGroup = new THREE.Group();
    const pulledDrawer = roundedBox(3.5, 0.6, 1.1, 0xb47b4a, 0.05);
    pulledDrawer.position.set(-6, 1.85, 3.35);
    this.stage3ContentsGroup.add(pulledDrawer);
    const drawerCards = paperStack(0, 0, 0, 5, 0xfffdf7);
    drawerCards.position.set(-6, 2.1, 3.35);
    this.stage3ContentsGroup.add(drawerCards);
    const contentLabel = cardText('Vector + chunk + source', 2.8, 0.72);
    contentLabel.position.set(-6, 2.9, 3.4);
    this.stage3ContentsGroup.add(contentLabel);
    g.add(this.stage3ContentsGroup);
    this.animateProp(3, this.stage3ContentsGroup, 'bob', 0.04, 1.2);

    this.stage3ShortcutsGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const layer = roundedBox(3.4 - i * 0.5, 0.12, 1.3 - i * 0.2, [0x0f766e, 0x14b8a6, 0x67e8f9][i], 0.04);
      layer.position.set(-6, 3.85 + i * 0.35, 2);
      this.stage3ShortcutsGroup.add(layer);
      this.animateProp(3, layer, 'bob', 0.07, 1.1 + i * 0.3);
    }
    const shortcutLabel = cardText('HNSW shortcut layers', 2.8, 0.72);
    shortcutLabel.position.set(-6, 5.1, 2);
    this.stage3ShortcutsGroup.add(shortcutLabel);
    this.stage3ShortcutsGroup.visible = false;
    g.add(this.stage3ShortcutsGroup);

    const stationLabel = cardText('🗄️ Vector Store — Offline', 3.6, 0.85);
    stationLabel.position.set(-6, 6.1, 2);
    g.add(stationLabel);
    this.animateProp(3, stationLabel, 'bob', 0.05, 1.1);
  }

  private buildLibrarian(): void {
    const g = this.stages[4];
    g.userData.partId = 'librarian';
    this.desk(g, 5.5, 0, 0xd6b493, 'librarian');

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.55, 1.0, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7 })
    );
    body.position.set(5.5, 2.0, 0);
    g.add(body);
    const head = sphere(0.4, 0xf5d0b0, 0.6);
    head.position.set(5.5, 3.15, 0);
    g.add(head);
    this.animateProp(4, head, 'bob', 0.03, 1.8);
    const hair = sphere(0.42, 0x44403c, 0.8);
    hair.scale.set(1, 0.75, 1);
    hair.position.set(5.5, 3.3, -0.02);
    g.add(hair);
    for (const dx of [-0.62, 0.62]) {
      const arm = cylinder(0.09, 0.09, 0.7, 0x0f766e, 0.7);
      arm.rotation.z = dx > 0 ? -0.5 : 0.5;
      arm.position.set(5.5 + dx * 0.9, 2.1, 0.15);
      g.add(arm);
      this.animateProp(4, arm, 'wave', dx > 0 ? 0.3 : 0.12, 2.4);
    }

    const slip = cardText('User query', 1.6, 0.5);
    slip.position.set(5.5, 1.6, 0.9);
    g.add(slip);
    this.animateProp(4, slip, 'bob', 0.05, 1.5);

    for (let i = 0; i < 3; i++) {
      const card = roundedBox(1.1, 0.08, 0.72, i === 0 ? 0xf59e0b : 0xfffdf7, 0.02);
      card.position.set(4.3 + i * 1.2, 1.2, 0.2);
      g.add(card);
      this.animateProp(4, card, 'bob', 0.025, 1.7 + i * 0.4);
    }

    for (let i = 0; i < 3; i++) {
      const extra = roundedBox(1.0, 0.08, 0.65, 0xe7e5e4, 0.02);
      extra.position.set(4.3 + i * 1.2, 1.2, -0.55);
      extra.visible = false;
      this.stage4ExtraCards.push(extra);
      g.add(extra);
    }

    this.stage4HybridBadge = cardText('Hybrid: dense + BM25', 2.7, 0.65);
    this.stage4HybridBadge.position.set(5.5, 4.0, 0);
    g.add(this.stage4HybridBadge);

    const stationLabel = cardText('🤖 Retriever — Online', 4.2, 0.85);
    stationLabel.position.set(5.5, 5.0, 0);
    g.add(stationLabel);
    this.animateProp(4, stationLabel, 'bob', 0.05, 1.2);
  }

  private buildWriter(): void {
    const g = this.stages[5];
    g.userData.partId = 'writer-desk';
    this.desk(g, 6.5, 2, 0xd6b493, 'writer-desk');

    const typewriter = roundedBox(1.8, 1.1, 1.2, 0x6d28d9, 0.08);
    typewriter.position.set(6.5, 1.75, 2);
    g.add(typewriter);
    const roller = cylinder(0.09, 0.09, 1.5, 0x4c1d95, 0.5);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(6.5, 2.35, 2);
    g.add(roller);
    const paperSheet = box(1.3, 0.02, 0.9, 0xfffdf7);
    paperSheet.position.set(6.5, 2.15, 1.6);
    paperSheet.rotation.x = -0.5;
    g.add(paperSheet);

    const coreGlow = new THREE.PointLight(0xa78bfa, 8, 6);
    coreGlow.position.set(6.5, 2.6, 2);
    g.add(coreGlow);
    this.animateProp(5, coreGlow, 'light', 2.5, 2.2);

    this.stage5GoodAnswer = cardText('Cited answer [1] [2]', 3.2, 0.9);
    this.stage5GoodAnswer.position.set(6.5, 3.9, 2);
    g.add(this.stage5GoodAnswer);
    this.animateProp(5, this.stage5GoodAnswer, 'bob', 0.06, 1.3);

    this.stage5Citations = new THREE.Group();
    for (const dx of [-1.0, 1.0]) {
      const ribbon = box(0.08, 1.4, 0.08, 0x6d28d9);
      ribbon.position.set(6.5 + dx, 3.0, 2.4);
      ribbon.rotation.z = dx * 0.25;
      this.stage5Citations.add(ribbon);
    }
    g.add(this.stage5Citations);

    this.stage5MissingAnswer = cardText('No relevant chunks — abstain', 3.2, 0.9);
    this.stage5MissingAnswer.position.set(6.5, 3.9, 2);
    this.stage5MissingAnswer.visible = false;
    g.add(this.stage5MissingAnswer);

    this.stage5OutdatedAnswer = cardText('Stale index snapshot!', 3.5, 0.9);
    this.stage5OutdatedAnswer.position.set(6.5, 3.9, 2);
    this.stage5OutdatedAnswer.visible = false;
    g.add(this.stage5OutdatedAnswer);
    this.animateProp(5, this.stage5OutdatedAnswer, 'bob', 0.06, 1.3);

    const lamp = deskLamp(0.9);
    lamp.position.set(8.3, 1.14, 2.7);
    g.add(lamp);

    const stationLabel = cardText('✍️ Generator — Online', 4.0, 0.85);
    stationLabel.position.set(6.5, 5.0, 2);
    g.add(stationLabel);
    this.animateProp(5, stationLabel, 'bob', 0.05, 1.2);
  }
}
