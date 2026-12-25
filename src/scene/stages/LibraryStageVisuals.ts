import * as THREE from 'three';
import { box, cardText } from '../components/LibraryProps';

export const CAMERA_POSES: [THREE.Vector3, THREE.Vector3][] = [
  [new THREE.Vector3(10, 8, 18), new THREE.Vector3(0, 1.5, 0)],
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

export class LibraryStageVisuals {
  readonly group = new THREE.Group();
  private readonly stages: THREE.Group[] = [];
  private readonly failureRing: THREE.Mesh;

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
    const top = box(4.2, 0.18, 2.2, color);
    top.position.set(x, 1.05, z);
    top.userData.partId = partId;
    group.add(top);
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
    const memory = cardText('AI guessing from memory');
    memory.position.set(-5, 2.1, 0);
    g.add(memory);
    this.stage0MemoryHighlight = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b })
    );
    this.stage0MemoryHighlight.rotation.x = Math.PI / 2;
    this.stage0MemoryHighlight.position.set(-5, 0.06, 0);
    this.stage0MemoryHighlight.visible = false;
    g.add(this.stage0MemoryHighlight);

    this.desk(g, 5, 0, 0x1d4ed8, 'smart-library');
    const lookup = cardText('AI using 3 library cards');
    lookup.position.set(5, 2.1, 0);
    g.add(lookup);
    this.stage0LibraryHighlight = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8 })
    );
    this.stage0LibraryHighlight.rotation.x = Math.PI / 2;
    this.stage0LibraryHighlight.position.set(5, 0.06, 0);
    g.add(this.stage0LibraryHighlight);
  }

  private buildCardCutting(): void {
    const g = this.stages[1];
    g.userData.partId = 'card-cutting';
    this.desk(g, -6, -2, 0xd6b493, 'card-cutting');
    const cutter = box(1.2, 0.55, 1.2, 0x64748b);
    cutter.position.set(-7.3, 1.45, -2);
    g.add(cutter);

    // Variant 0: Too Tiny
    const tinyGroup = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const strip = box(0.28, 0.05, 0.9, 0xfef3c7);
      strip.position.set(-6.1 + i * 0.34, 1.2, -2);
      tinyGroup.add(strip);
    }
    tinyGroup.visible = false;
    this.stage1Variants.push(tinyGroup);
    g.add(tinyGroup);

    // Variant 1: Just Right (Overlap)
    const rightGroup = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const card = box(0.72, 0.06, 1.05, i % 2 === 0 ? 0xfef3c7 : 0xf0fdfa);
      card.position.set(-5.8 + i * 0.68, 1.22, -2);
      card.rotation.y = (i - 2) * 0.04;
      rightGroup.add(card);
      if (i < 4) {
        const ribbon = box(0.26, 0.04, 0.35, 0x0f766e);
        ribbon.position.set(-5.46 + i * 0.68, 1.28, -2);
        rightGroup.add(ribbon);
      }
    }
    this.stage1Variants.push(rightGroup);
    g.add(rightGroup);

    // Variant 2: Too Big
    const bigGroup = new THREE.Group();
    for (let i = 0; i < 2; i++) {
      const slab = box(1.55, 0.14, 1.4, 0xfde68a);
      slab.position.set(-5.6 + i * 1.7, 1.25, -2);
      bigGroup.add(slab);
    }
    bigGroup.visible = false;
    this.stage1Variants.push(bigGroup);
    g.add(bigGroup);
  }

  private buildTopicMap(): void {
    const g = this.stages[2];
    g.userData.partId = 'topic-map';
    const colors = [0x0f766e, 0x14b8a6, 0x6366f1, 0xf59e0b];
    for (let i = 0; i < 18; i++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 16),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length] })
      );
      dot.position.set(
        -7 + (i % 6) * 0.8 + (i % 3) * 0.16,
        0.35 + (i % 4) * 0.55,
        -2 + Math.floor(i / 6) * 1.1
      );
      g.add(dot);
    }
    const lens = box(0.18, 2.8, 2.8, 0x67e8f9);
    lens.position.set(-6, 2.2, -2);
    g.add(lens);

    this.stage2Bridge = box(1.5, 0.08, 0.12, 0x0f766e);
    this.stage2Bridge.position.set(-4.8, 2.3, -0.5);
    g.add(this.stage2Bridge);

    this.stage2SynonymLabel = cardText('time off = vacation', 2.6, 0.65);
    this.stage2SynonymLabel.position.set(-4.8, 3.0, -0.5);
    g.add(this.stage2SynonymLabel);
  }

  private buildCatalog(): void {
    const g = this.stages[3];
    g.userData.partId = 'card-catalog';
    const cabinet = box(4.2, 3.4, 1.5, 0x64748b);
    cabinet.position.set(-6, 1.7, 2);
    g.add(cabinet);
    for (let i = 0; i < 3; i++) {
      const drawer = box(3.7, 0.72, 0.12, i === 1 ? 0xfef3c7 : 0xf8fafc);
      drawer.position.set(-6, 0.95 + i * 0.9, 2.82);
      g.add(drawer);
    }

    this.stage3ContentsGroup = new THREE.Group();
    const pulledDrawer = box(3.5, 0.6, 1.1, 0xfef3c7);
    pulledDrawer.position.set(-6, 1.85, 3.35);
    this.stage3ContentsGroup.add(pulledDrawer);
    const contentLabel = cardText('Dot + Full Text + p. 4', 2.8, 0.72);
    contentLabel.position.set(-6, 2.8, 3.4);
    this.stage3ContentsGroup.add(contentLabel);
    g.add(this.stage3ContentsGroup);

    this.stage3ShortcutsGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const layer = box(3.4 - i * 0.5, 0.12, 1.3 - i * 0.2, [0x0f766e, 0x14b8a6, 0x67e8f9][i]);
      layer.position.set(-6, 3.65 + i * 0.35, 2);
      this.stage3ShortcutsGroup.add(layer);
    }
    const shortcutLabel = cardText('3 Fast Shortcut Layers', 2.8, 0.72);
    shortcutLabel.position.set(-6, 4.9, 2);
    this.stage3ShortcutsGroup.add(shortcutLabel);
    this.stage3ShortcutsGroup.visible = false;
    g.add(this.stage3ShortcutsGroup);
  }

  private buildLibrarian(): void {
    const g = this.stages[4];
    g.userData.partId = 'librarian';
    this.desk(g, 5.5, 0, 0xd6b493, 'librarian');
    const person = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.55, 1.1, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f766e })
    );
    person.position.set(5.5, 2.1, 0);
    g.add(person);

    for (let i = 0; i < 3; i++) {
      const card = box(1.1, 0.08, 0.72, i === 0 ? 0xf59e0b : 0xffffff);
      card.position.set(4.3 + i * 1.2, 1.24, 0.2);
      g.add(card);
    }

    for (let i = 0; i < 3; i++) {
      const extra = box(1.0, 0.08, 0.65, 0xe2e8f0);
      extra.position.set(4.3 + i * 1.2, 1.24, -0.55);
      extra.visible = false;
      this.stage4ExtraCards.push(extra);
      g.add(extra);
    }

    this.stage4HybridBadge = cardText('Exact Match + Meaning', 2.7, 0.65);
    this.stage4HybridBadge.position.set(5.5, 3.6, 0);
    g.add(this.stage4HybridBadge);
  }

  private buildWriter(): void {
    const g = this.stages[5];
    g.userData.partId = 'writer-desk';
    this.desk(g, 6.5, 2, 0xd6b493, 'writer-desk');
    const core = box(1.8, 2.2, 1.2, 0x6d28d9);
    core.position.set(6.5, 2.1, 2);
    g.add(core);

    this.stage5GoodAnswer = cardText('Cited answer [1] [2]', 3.2, 0.9);
    this.stage5GoodAnswer.position.set(6.5, 3.8, 2);
    g.add(this.stage5GoodAnswer);

    this.stage5Citations = new THREE.Group();
    for (const dx of [-1.0, 1.0]) {
      const ribbon = box(0.08, 1.4, 0.08, 0x6d28d9);
      ribbon.position.set(6.5 + dx, 2.9, 2.4);
      ribbon.rotation.z = dx * 0.25;
      this.stage5Citations.add(ribbon);
    }
    g.add(this.stage5Citations);

    this.stage5MissingAnswer = cardText("I couldn't find that.", 3.2, 0.9);
    this.stage5MissingAnswer.position.set(6.5, 3.8, 2);
    this.stage5MissingAnswer.visible = false;
    g.add(this.stage5MissingAnswer);

    this.stage5OutdatedAnswer = cardText('Warning: Outdated 2021 page!', 3.5, 0.9);
    this.stage5OutdatedAnswer.position.set(6.5, 3.8, 2);
    this.stage5OutdatedAnswer.visible = false;
    g.add(this.stage5OutdatedAnswer);
  }
}
