import * as THREE from 'three';
import { SCENARIOS } from '../../data/scenarios';
import type { Scenario } from '../../data/scenarios';
import type { ChapterId, JourneyStep } from '../../data/journey';
import { getStepById } from '../../data/journey';
import { getRetrievedCards } from '../../state/scenarioOutcome';
import { planStep } from '../journeyPlan';
import type { StepPlan } from '../journeyPlan';
import {
  STATION_POS,
  STEP_WAYPOINTS,
  chapterTint,
  v3,
} from '../layout';
import type { Vec3 } from '../layout';
import {
  badgeText,
  box,
  cardText,
  cylinder,
  deskLamp,
  disposeTree,
  paperStack,
  pencil,
  roundedBox,
  sphere,
} from '../components/LibraryProps';

const DRAWER_POS = v3(0, 1.32, 4.35);
const TRAY_POS = STATION_POS.ranking;
const WRITER_POS = STATION_POS.writer;
const TOKEN_SPEED = 3.4; // world units per second

interface Tween {
  obj: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  delay: number;
  onDone?: () => void;
}

interface Station {
  id: string;
  group: THREE.Group;
  ring: THREE.Mesh;
  dimmed: boolean;
}

export class JourneyWorld {
  readonly group = new THREE.Group();
  readonly stationsGroup = new THREE.Group();

  onSettled: (() => void) | null = null;

  private scenarioIndex = -1;
  private selections: Record<string, number[]> = {};
  private currentStepId: string | null = null;
  private retrievedAligned = true;
  private wasAnimating = false;

  private readonly stations = new Map<string, Station>();
  private tweens: Tween[] = [];
  private clock = 0;

  // Tokens
  private readonly documentToken = new THREE.Group();
  private readonly docCard = new THREE.Group();
  private readonly chunkCards = new THREE.Group();
  private readonly chunkBadges = new THREE.Group();
  private readonly questionToken = new THREE.Group();
  private readonly queryBadge = new THREE.Group();
  private readonly retrievedGroup = new THREE.Group();
  private readonly retrievedCards: THREE.Group[] = [];
  private readonly answerGroup = new THREE.Group();
  private answerSprite: THREE.Sprite | null = null;
  private citationThreads: THREE.Group | null = null;

  // Routes and highlights
  private readonly routesGroup = new THREE.Group();
  private docRoute: THREE.Line | null = null;
  private questionRoute: THREE.Line | null = null;
  private legGlow: THREE.Mesh | null = null;
  private overviewMode = false;

  private chunkMode = 'just-right';

  constructor() {
    this.group.add(this.stationsGroup);
    this.buildStations();
    this.buildRoutes();
    this.buildTokens();
    this.group.add(this.documentToken, this.questionToken, this.retrievedGroup, this.answerGroup);
    this.documentToken.position.set(-11.5, 1.35, -6.5);
    this.questionToken.position.set(11.5, 1.35, -6.5);
    this.questionToken.visible = false;
    this.retrievedGroup.visible = false;
    this.answerGroup.visible = false;
    this.setScenario(0);
    this.setStepVisual('doc-intake');
    const firstStep = getStepById('doc-intake');
    if (firstStep) this.snapTokensToStep(firstStep);
  }

  // ------------------------------------------------------------------
  // State in
  // ------------------------------------------------------------------

  setScenario(index: number): void {
    if (index === this.scenarioIndex) return;
    this.scenarioIndex = index;
    this.rebuildScenarioLabels();
  }

  private get scenario(): Scenario {
    return SCENARIOS[this.scenarioIndex] ?? SCENARIOS[0];
  }

  setSelections(selections: Record<string, number[]>): void {
    this.selections = selections;
    const mode = this.selectionFor('doc-chunks', 0);
    if (mode === 'tiny' || mode === 'huge' || mode === 'just-right') {
      this.chunkMode = mode;
      this.layoutChunkCards();
    }
  }

  private selectionFor(stepId: string, groupIndex: number): string {
    const step = getStepById(stepId);
    const group = step?.toggleGroups[groupIndex];
    if (!step || !group) return '';
    const row = this.selections[stepId];
    const optionIndex = row?.[groupIndex] ?? group.defaultIndex;
    return group.options[optionIndex]?.id ?? '';
  }

  // ------------------------------------------------------------------
  // Stations
  // ------------------------------------------------------------------

  private station(id: string, x: number, z: number): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.userData.stationId = id;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.07, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.07;
    ring.visible = false;
    group.add(ring);
    this.stationsGroup.add(group);
    this.stations.set(id, { id, group, ring, dimmed: false });
    return group;
  }

  private deskAt(group: THREE.Group, x: number, z: number, color = 0xd6b493): void {
    const top = roundedBox(3.4, 0.18, 1.9, color, 0.06, 0.55);
    top.position.set(x, 1.05, z);
    group.add(top);
    const modesty = box(2.9, 0.7, 0.1, 0x8a5a37);
    modesty.position.set(x, 0.62, z - 0.85);
    group.add(modesty);
    for (const dx of [-1.35, 1.35]) {
      const leg = box(0.16, 1, 0.16, 0x8a5a37);
      leg.position.set(x + dx, 0.5, z);
      group.add(leg);
    }
  }

  private stationLabel(group: THREE.Group, text: string, x: number, y: number, z: number): void {
    const label = cardText(text, 3.4, 0.8, { font: '800 36px system-ui' });
    label.position.set(x, y, z);
    group.add(label);
  }

  private buildStations(): void {
    this.buildIntake();
    this.buildChunking();
    this.buildEmbedding();
    this.buildCabinet();
    this.buildQuestionDesk();
    this.buildSearchGateway();
    this.buildRankingTray();
    this.buildWriterDesk();
  }

  private buildIntake(): void {
    const g = this.station('intake', -8, -4);
    this.deskAt(g, 0, 0);
    const tray = roundedBox(1.7, 0.1, 1.2, 0xb47b4a, 0.04);
    tray.position.set(0, 1.18, 0.2);
    g.add(tray);
    const stack = paperStack(0, 0, 0, 4);
    stack.position.set(0, 1.24, 0.2);
    g.add(stack);
    const slot = box(1.4, 0.06, 0.9, 0x8a5a37);
    slot.position.set(0, 1.16, -0.5);
    g.add(slot);
    this.stationLabel(g, 'INTAKE', 0, 3.4, 0);
  }

  private buildChunking(): void {
    const g = this.station('chunking', -8, -0.5);
    this.deskAt(g, 0, 0);
    const base = roundedBox(1.2, 0.16, 1.0, 0x78716c, 0.05);
    base.position.set(-0.7, 1.3, 0.3);
    g.add(base);
    const blade = roundedBox(1.0, 0.26, 0.8, 0x94a3b8, 0.04, 0.35);
    blade.position.set(-0.7, 1.5, 0.3);
    blade.rotation.z = 0.12;
    g.add(blade);
    const handle = cylinder(0.05, 0.05, 0.45, 0x44403c);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(-0.7, 1.78, 0.3);
    g.add(handle);
    const p = pencil(0.9, 1.16, 0.5, 0.4);
    g.add(p);
    this.stationLabel(g, 'CHUNKING', 0, 3.4, 0);
  }

  private buildEmbedding(): void {
    const g = this.station('embedding', -8, 3);
    const grid = new THREE.GridHelper(7, 7, 0xd9cdb8, 0xeadfc9);
    grid.position.set(0, 0.12, 0);
    const gridMaterial = grid.material as THREE.Material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.6;
    g.add(grid);
    const colors = [0x0f766e, 0x14b8a6, 0x6366f1, 0xd97706];
    const positions: THREE.Vector3[] = [];
    for (let i = 0; i < 14; i++) {
      const dot = sphere(0.13, colors[i % colors.length], 0.45);
      dot.position.set(
        -2.4 + (i % 5) * 1.15 + (i % 3) * 0.14,
        0.4 + (i % 4) * 0.5,
        -1.6 + Math.floor(i / 5) * 1.5
      );
      positions.push(dot.position.clone());
      g.add(dot);
    }
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        if (positions[i].distanceTo(positions[j]) < 1.1) {
          const a = positions[i];
          const b = positions[j];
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
    const lens = roundedBox(0.16, 2.6, 2.6, 0x67e8f9, 0.05);
    lens.position.set(0, 2.3, 0);
    g.add(lens);
    this.stationLabel(g, 'EMBEDDING', 0, 4.6, 0);
  }

  private buildCabinet(): void {
    const g = this.station('cabinet', 0, 3.4);
    const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3f, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 1.6), wood);
    body.position.set(0, 1.6, 0);
    g.add(body);
    const top = roundedBox(4.6, 0.18, 1.8, 0xb47b4a, 0.05);
    top.position.set(0, 3.3, 0);
    g.add(top);
    for (let i = 0; i < 3; i++) {
      const face = roundedBox(3.9, 0.72, 0.12, 0xb47b4a, 0.05);
      face.position.set(0, 0.85 + i * 0.92, 0.82);
      g.add(face);
      const handle = cylinder(0.045, 0.045, 0.55, 0x57534e, 0.4);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 0.85 + i * 0.92, 0.92);
      g.add(handle);
    }
    // Payload contents vs HNSW shortcut layers — the storage-view toggle.
    const contents = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const drawerCard = box(3.2, 0.4, 0.08, i === 1 ? 0xfef3c7 : 0xfffdf7);
      drawerCard.position.set(0, 0.85 + i * 0.92, 0.9);
      contents.add(drawerCard);
      for (let c = 0; c < 4; c++) {
        const dot = sphere(0.05, [0x0f766e, 0xb45309, 0x6d28d9, 0x1d4ed8][c], 0.5);
        dot.position.set(-1.35 + c * 0.9, 0.85 + i * 0.92 + 0.14, 0.95);
        contents.add(dot);
      }
    }
    g.add(contents);

    const shortcuts = new THREE.Group();
    shortcuts.visible = false;
    for (let i = 0; i < 3; i++) {
      const layer = roundedBox(3.6 - i * 0.5, 0.1, 0.5 - i * 0.08, [0x0f766e, 0x14b8a6, 0x67e8f9][i], 0.03);
      layer.position.set(0, 3.75 + i * 0.32, 0.4);
      shortcuts.add(layer);
    }
    const shortcutLabel = cardText('HNSW shortcut layers', 2.8, 0.7);
    shortcutLabel.position.set(0, 4.9, 0.4);
    shortcuts.add(shortcutLabel);
    g.add(shortcuts);
    g.userData.contentsGroup = contents;
    g.userData.shortcutsGroup = shortcuts;

    this.stationLabel(g, 'VECTOR CABINET', 0, 5.4, 0);
  }

  private buildQuestionDesk(): void {
    const g = this.station('question', 8, -4);
    this.deskAt(g, 0, 0, 0xd6b493);
    const stand = cylinder(0.05, 0.07, 0.5, 0x8a5a37);
    stand.position.set(0, 1.45, 0.3);
    g.add(stand);
    this.stationLabel(g, 'QUESTION DESK', 0, 3.4, 0);
  }

  private buildSearchGateway(): void {
    const g = this.station('search', 8, -0.5);
    const stone = new THREE.MeshStandardMaterial({ color: 0xb8a88f, roughness: 0.8 });
    for (const dx of [-1.6, 1.6]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.0, 0.5), stone);
      pillar.position.set(dx, 1.5, 0);
      pillar.castShadow = true;
      g.add(pillar);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.5, 0.6), stone);
    beam.position.set(0, 3.2, 0);
    beam.castShadow = true;
    g.add(beam);
    const sign = cardText('SEARCH', 2.2, 0.7, { fg: '#0f766e', font: '800 40px system-ui' });
    sign.position.set(0, 3.9, 0);
    g.add(sign);
    const pad = cylinder(1.5, 1.5, 0.06, 0xd8b48f, 0.95);
    pad.scale.z = 0.6;
    pad.position.set(0, 0.03, 0.4);
    g.add(pad);
    this.stationLabel(g, 'SEARCH GATEWAY', 0, 4.8, 0);
  }

  private buildRankingTray(): void {
    const g = this.station('ranking', 8, 2.6);
    const tray = roundedBox(3.2, 0.35, 1.5, 0x9a6a3f, 0.06);
    tray.position.set(0, 0.95, 0);
    g.add(tray);
    for (const dx of [-1.5, 1.5]) {
      const lip = box(0.12, 0.4, 1.5, 0x7c4f2a);
      lip.position.set(dx, 1.15, 0);
      g.add(lip);
    }
    const scaleBar = box(2.8, 0.05, 0.08, 0xd97706);
    scaleBar.position.set(0, 1.32, -0.4);
    g.add(scaleBar);
    this.stationLabel(g, 'RANKING TRAY', 0, 3.2, 0);
  }

  private buildWriterDesk(): void {
    const g = this.station('writer', 9, 5.6);
    this.deskAt(g, 0, 0);
    const typewriter = roundedBox(1.6, 1.0, 1.1, 0x6d28d9, 0.08);
    typewriter.position.set(-0.6, 1.7, 0.2);
    g.add(typewriter);
    const roller = cylinder(0.08, 0.08, 1.3, 0x4c1d95, 0.5);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(-0.6, 2.28, 0.2);
    g.add(roller);
    const sheet = box(1.2, 0.02, 0.85, 0xfffdf7);
    sheet.position.set(-0.6, 2.1, -0.35);
    sheet.rotation.x = -0.5;
    g.add(sheet);
    const lamp = deskLamp(0.9);
    lamp.position.set(1.3, 1.14, 0.7);
    g.add(lamp);
    const promptSlot = box(1.0, 0.05, 0.7, 0xfef3c7);
    promptSlot.position.set(0.9, 1.35, 0.4);
    promptSlot.rotation.y = -0.2;
    g.add(promptSlot);
    g.userData.promptSlot = promptSlot;
    this.stationLabel(g, "WRITER'S DESK", 0, 3.6, 0);
  }

  // ------------------------------------------------------------------
  // Routes (both journeys, shown in overview)
  // ------------------------------------------------------------------

  private buildRoutes(): void {
    this.docRoute = this.makeRoute(
      [
        v3(-11.5, 0.06, -6.5),
        STATION_POS.intake,
        STATION_POS.chunking,
        STATION_POS.embedding,
        v3(0, 0.06, 4.3),
      ],
      0x0f766e
    );
    this.questionRoute = this.makeRoute(
      [
        v3(11.5, 0.06, -6.5),
        STATION_POS.question,
        STATION_POS.search,
        v3(0.9, 0.06, 4.3),
        STATION_POS.ranking,
        STATION_POS.writer,
      ],
      0xd97706
    );
    this.routesGroup.add(this.docRoute, this.questionRoute);
    this.routesGroup.visible = false;
    this.group.add(this.routesGroup);
  }

  private makeRoute(points: Vec3[], color: number): THREE.Line {
    const vecs = points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(vecs);
    const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
    const material = new THREE.LineDashedMaterial({
      color,
      dashSize: 0.35,
      gapSize: 0.22,
      transparent: true,
      opacity: 0.55,
    });
    const line = new THREE.Line(geometry, material);
    line.computeLineDistances();
    return line;
  }

  // ------------------------------------------------------------------
  // Tokens
  // ------------------------------------------------------------------

  private buildTokens(): void {
    // Document token: one labelled paper card that becomes chunk cards.
    const docMesh = roundedBox(1.15, 0.06, 1.45, 0xfffdf7, 0.03);
    docMesh.position.y = 0.1;
    this.docCard.add(docMesh);
    this.documentToken.add(this.docCard);

    this.chunkCards.position.y = 0.1;
    this.chunkBadges.position.y = 0.1;
    this.documentToken.add(this.chunkCards, this.chunkBadges);
    this.chunkCards.visible = false;
    this.chunkBadges.visible = false;

    // Question token: a speech bubble labelled with the scenario question.
    const bubble = roundedBox(1.9, 1.05, 0.18, 0xfef3c7, 0.16, 0.55);
    bubble.position.y = 0.15;
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.4, 4),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 })
    );
    tail.rotation.x = Math.PI;
    tail.position.set(0, -0.35, 0.1);
    this.questionToken.add(bubble, tail);
    const bubbleLabel = cardText('', 2.6, 0.8);
    bubbleLabel.position.set(0, 0.15, 0.16);
    bubbleLabel.name = 'bubble-label';
    this.questionToken.add(bubbleLabel);

    this.queryBadge.position.set(0, 0.95, 0);
    this.questionToken.add(this.queryBadge);
    this.queryBadge.visible = false;
  }

  private rebuildScenarioLabels(): void {
    const scenario = this.scenario;
    // Document card label.
    this.docCard.traverse((object) => {
      if (object instanceof THREE.Sprite && object.name === 'doc-label') {
        this.docCard.remove(object);
        disposeTree(object);
      }
    });
    const docLabel = cardText(scenario.documentLabel, 2.6, 0.85);
    docLabel.name = 'doc-label';
    docLabel.position.set(0, 0.75, 0);
    this.docCard.add(docLabel);

    // Question bubble label — shortened so it fits the bubble.
    const bubbleLabel = this.questionToken.getObjectByName('bubble-label');
    if (bubbleLabel) {
      const parent = bubbleLabel.parent;
      parent?.remove(bubbleLabel);
      disposeTree(bubbleLabel);
    }
    const shortQuestion = scenario.question.length > 42
      ? `${scenario.question.slice(0, 40)}…`
      : scenario.question;
    const qLabel = cardText(`“${shortQuestion}”`, 2.9, 0.85, { fg: '#92400e' });
    qLabel.name = 'bubble-label';
    qLabel.position.set(0, 0.15, 0.17);
    this.questionToken.add(qLabel);

    // Chunk cards and retrieved cards depend on scenario data.
    this.layoutChunkCards();
    this.clearRetrievedCards();
    this.layoutAnswer();
  }

  /** Rebuild the chunk cards for the current scenario and chunk-size mode. */
  private layoutChunkCards(): void {
    disposeTree(this.chunkCards);
    disposeTree(this.chunkBadges);
    this.chunkCards.clear();
    this.chunkBadges.clear();
    const chunks = this.scenario.chunks;
    const n = chunks.length;

    if (this.chunkMode === 'tiny') {
      // Many thin context-starved slivers.
      for (let i = 0; i < n * 2; i++) {
        const strip = roundedBox(0.3, 0.04, 0.85, 0xfef3c7, 0.015);
        strip.position.set((i - (n * 2 - 1) / 2) * 0.36, 0, (i % 3 - 1) * 0.14);
        strip.rotation.y = (i % 3 - 1) * 0.1;
        this.chunkCards.add(strip);
      }
      return;
    }
    if (this.chunkMode === 'huge') {
      const slabs = Math.max(1, Math.ceil(n / 2));
      for (let i = 0; i < slabs; i++) {
        const slab = roundedBox(1.5, 0.1, 1.1, 0xfde68a, 0.05);
        slab.position.set((i - (slabs - 1) / 2) * 1.7, 0, (i % 2) * 0.15);
        this.chunkCards.add(slab);
      }
      return;
    }

    // Just right: one overlapping card per chunk with its section label.
    for (let i = 0; i < n; i++) {
      const chunk = chunks[i];
      const card = roundedBox(0.95, 0.055, 1.15, i % 2 === 0 ? 0xfef3c7 : 0xf0fdfa, 0.02);
      card.position.set((i - (n - 1) / 2) * 0.72, 0, (i % 2) * 0.1);
      card.rotation.y = (i - (n - 1) / 2) * 0.05;
      card.userData.chunkId = chunk.id;
      card.userData.relevant = chunk.relevant;
      this.chunkCards.add(card);
      const label = cardText(chunk.label, 1.3, 0.42, { font: '700 30px system-ui' });
      label.position.set(card.position.x, 0.62, card.position.z);
      this.chunkCards.add(label);
      if (i < n - 1) {
        const ribbon = roundedBox(0.28, 0.04, 0.35, 0x0f766e, 0.015);
        ribbon.position.set(card.position.x + 0.36, 0.02, card.position.z);
        this.chunkCards.add(ribbon);
      }
    }
  }

  private layoutChunkBadges(): void {
    disposeTree(this.chunkBadges);
    this.chunkBadges.clear();
    if (this.chunkMode !== 'just-right') return;
    const chunks = this.scenario.chunks;
    const n = chunks.length;
    for (let i = 0; i < n; i++) {
      const badge = sphere(0.11, 0x22d3ee, 0.35);
      badge.position.set((i - (n - 1) / 2) * 0.72, 0.55, (i % 2) * 0.1);
      this.chunkBadges.add(badge);
    }
  }

  // ------------------------------------------------------------------
  // Retrieved cards (question journey)
  // ------------------------------------------------------------------

  private clearRetrievedCards(): void {
    for (const card of this.retrievedCards) {
      this.retrievedGroup.remove(card);
      disposeTree(card);
    }
    this.retrievedCards.length = 0;
    this.rankBadges.forEach((badge) => {
      this.retrievedGroup.remove(badge);
      disposeTree(badge);
    });
    this.rankBadges = [];
  }

  private rankBadges: THREE.Sprite[] = [];

  private buildRetrievedCards(): void {
    this.clearRetrievedCards();
    const searchSel = this.selections['q-search'] ?? [];
    const rankSel = this.selections['q-rank'] ?? [];
    const { cards, aligned } = getRetrievedCards(this.scenario, searchSel, rankSel);
    this.retrievedAligned = aligned;
    if (cards.length === 0) return;

    const n = cards.length;
    cards.forEach((chunk, i) => {
      const group = new THREE.Group();
      const color = aligned
        ? chunk.relevant
          ? 0xfef3c7
          : 0xe7e5e4
        : 0xfecaca;
      const card = roundedBox(0.9, 0.05, 1.1, color, 0.02);
      card.userData.chunkId = chunk.id;
      card.userData.relevant = chunk.relevant;
      group.add(card);
      const label = cardText(chunk.label, 1.25, 0.4, {
        font: '700 30px system-ui',
        fg: aligned ? '#292524' : '#b91c1c',
      });
      label.position.set(0, 0.55, 0);
      group.add(label);
      if (!aligned) {
        // Wrong-model retrieval: cards visibly fail to align.
        group.position.set(
          TRAY_POS.x + (i - (n - 1) / 2) * 0.8 + (i % 2 ? 0.22 : -0.18),
          1.28 + (i % 3) * 0.22,
          TRAY_POS.z + (i % 2 ? 0.3 : -0.25)
        );
        group.rotation.y = (i - (n - 1) / 2) * 0.35;
        group.rotation.z = (i % 2 ? 1 : -1) * 0.12;
      } else {
        group.position.set(
          TRAY_POS.x + (i - (n - 1) / 2) * 0.85,
          1.22,
          TRAY_POS.z
        );
      }
      this.retrievedGroup.add(group);
      this.retrievedCards.push(group);

      const rankBadge = badgeText(`${i + 1}`, '#b45309');
      rankBadge.position.set(group.position.x, 2.1, group.position.z);
      rankBadge.visible = false;
      this.retrievedGroup.add(rankBadge);
      this.rankBadges.push(rankBadge);
    });
  }

  // ------------------------------------------------------------------
  // Answer sheet (writer's desk)
  // ------------------------------------------------------------------

  private layoutAnswer(): void {
    if (this.answerSprite) {
      this.answerGroup.remove(this.answerSprite);
      disposeTree(this.answerSprite);
      this.answerSprite = null;
    }
    if (this.citationThreads) {
      this.answerGroup.remove(this.citationThreads);
      disposeTree(this.citationThreads);
      this.citationThreads = null;
    }
    const outcome = this.selectionFor('q-answer', 0);
    let text = 'Cited answer [1]';
    let bg = '#fffdf7';
    let fg = '#0f766e';
    if (outcome === 'missing') {
      text = 'Abstain — not in the docs';
      bg = '#fffbeb';
      fg = '#92400e';
    } else if (outcome === 'outdated') {
      text = 'Stale index answer!';
      bg = '#fef2f2';
      fg = '#b91c1c';
    } else if (!this.scenario.answerable) {
      text = 'Abstain — not in the docs';
      bg = '#fffbeb';
      fg = '#92400e';
    }
    const sprite = cardText(text, 3.4, 1.0, { bg, fg, font: '800 34px system-ui' });
    sprite.position.set(WRITER_POS.x, 3.7, WRITER_POS.z);
    this.answerGroup.add(sprite);
    this.answerSprite = sprite;

    // Citation threads from the answer sheet back to the source cards.
    if (outcome === 'good' || (outcome !== 'missing' && outcome !== 'outdated' && this.scenario.answerable)) {
      const threads = new THREE.Group();
      const topCards = this.retrievedCards.slice(0, 2);
      topCards.forEach((card, i) => {
        const from = new THREE.Vector3(WRITER_POS.x, 3.3, WRITER_POS.z);
        const to = card.position.clone();
        to.y += 0.4;
        const mid = from.clone().lerp(to, 0.5);
        mid.y -= 0.8;
        const curve = new THREE.CatmullRomCurve3([from, mid, to]);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 12, 0.025, 6),
          new THREE.MeshBasicMaterial({ color: 0x6d28d9, transparent: true, opacity: 0.7 })
        );
        threads.add(tube);
        void i;
      });
      this.answerGroup.add(threads);
      this.citationThreads = threads;
    }
  }

  // ------------------------------------------------------------------
  // Per-step static arrangement (no token motion)
  // ------------------------------------------------------------------

  /**
   * Apply everything about a step that is not token travel: which cards are
   * visible, where stored chunks sit, answer-sheet state, route glow.
   */
  setStepVisual(stepId: string): void {
    const step = getStepById(stepId);
    if (!step) return;
    this.currentStepId = stepId;
    const chapter: ChapterId = step.chapterId;

    // Cabinet storage view toggle.
    const cabinet = this.stations.get('cabinet')?.group;
    if (cabinet) {
      const view = this.selectionFor('doc-store', 0);
      const contents = cabinet.userData.contentsGroup as THREE.Group | undefined;
      const shortcuts = cabinet.userData.shortcutsGroup as THREE.Group | undefined;
      if (contents) contents.visible = view !== 'shortcuts';
      if (shortcuts) shortcuts.visible = view === 'shortcuts';
    }

    // Query-vector badge once the question has been embedded (search onward).
    const inQuestionEarly = chapter === 'question';
    this.queryBadge.visible = false;
    while (this.queryBadge.children.length > 0) {
      const child = this.queryBadge.children[0];
      this.queryBadge.remove(child);
      disposeTree(child);
    }
    if (inQuestionEarly && stepId !== 'q-arrive') {
      const queryMode = this.selectionFor('q-search', 0);
      const badge = this.makeQueryBadge(queryMode || 'hybrid');
      badge.position.set(0, 0, 0);
      this.queryBadge.add(badge);
      this.queryBadge.visible = true;
    }

    // Document token end-state. Position is owned by playStep/snapTokens —
    // only cross-chapter entry teleports it into the cabinet here.
    if (chapter === 'question') {
      this.ensureDocumentStored();
    }
    this.docCard.visible = stepId === 'doc-intake';
    this.chunkCards.visible =
      chapter === 'question' || ['doc-chunks', 'doc-embed', 'doc-store'].includes(stepId);
    this.chunkBadges.visible =
      chapter === 'question' || ['doc-embed', 'doc-store'].includes(stepId);
    if (this.chunkBadges.visible && this.chunkMode === 'just-right') this.layoutChunkBadges();

    // Question journey props.
    this.questionToken.visible = chapter === 'question';
    this.retrievedGroup.visible =
      chapter === 'question' && ['q-search', 'q-rank', 'q-answer'].includes(stepId);
    this.answerGroup.visible = stepId === 'q-answer';
    if (this.retrievedGroup.visible) this.buildRetrievedCards();
    if (stepId === 'q-answer') this.layoutAnswer();
    this.rankBadges.forEach((badge) => {
      badge.visible = stepId === 'q-rank' || stepId === 'q-answer';
    });
  }

  private makeQueryBadge(mode: string): THREE.Sprite {
    const labels: Record<string, string> = {
      hybrid: 'query vector · hybrid',
      dense: 'query vector · dense',
      mismatch: 'query vector · WRONG MODEL',
    };
    return badgeText(labels[mode] ?? 'query vector', mode === 'mismatch' ? '#b91c1c' : '#0f766e');
  }

  /** Ensure the document's chunk cards sit in the cabinet drawer. */
  private ensureDocumentStored(): void {
    this.documentToken.position.set(DRAWER_POS.x, DRAWER_POS.y, DRAWER_POS.z);
    this.documentToken.userData.baseY = DRAWER_POS.y;
    this.documentToken.rotation.set(0, 0, 0);
    this.docCard.visible = false;
    this.chunkCards.visible = true;
    this.chunkBadges.visible = true;
    if (this.chunkMode === 'just-right') this.layoutChunkBadges();
  }

  /** Tray slot for retrieved card i of n (aligned retrieval only). */
  private traySlot(i: number, n: number): THREE.Vector3 {
    return new THREE.Vector3(TRAY_POS.x + (i - (n - 1) / 2) * 0.85, 1.22, TRAY_POS.z);
  }

  /** Snap every token to its canonical resting place for this step. */
  private snapTokensToStep(step: JourneyStep): void {
    const waypoints = STEP_WAYPOINTS[step.id];
    if (!waypoints) return;
    const end = waypoints[waypoints.length - 1];
    if (step.chapterId === 'document') {
      if (step.id === 'doc-store') {
        this.ensureDocumentStored();
      } else {
        this.documentToken.position.set(end.x, end.y, end.z);
      }
      this.documentToken.userData.baseY = this.documentToken.position.y;
    } else {
      if (step.actor === 'question' || step.id === 'q-answer') {
        this.questionToken.position.set(end.x, end.y, end.z);
        this.questionToken.userData.baseY = end.y;
      }
      if (['q-search', 'q-rank'].includes(step.id)) {
        this.layoutRetrievedSlots();
      }
      if (step.id === 'q-answer') {
        // The ranked cards already rode to the writer's prompt stack.
        const anchor = this.promptAnchor();
        const n = this.retrievedCards.length;
        this.retrievedCards.forEach((card, i) => {
          card.position.set(
            anchor.x + (i - (n - 1) / 2) * 0.28,
            anchor.y,
            anchor.z + (i % 2) * 0.12
          );
          card.rotation.set(0, 0, 0);
          const badge = this.rankBadges[i];
          if (badge) badge.position.set(card.position.x, card.position.y + 0.85, card.position.z);
        });
        this.answerGroup.visible = true;
        this.layoutAnswer();
      }
    }
  }

  /** Even out retrieved cards into tray slots (used for instant states). */
  private layoutRetrievedSlots(): void {
    const n = this.retrievedCards.length;
    this.retrievedCards.forEach((card, i) => {
      if (this.retrievedAligned) {
        card.position.copy(this.traySlot(i, n));
        card.rotation.set(0, 0, 0);
      }
      const badge = this.rankBadges[i];
      if (badge) badge.position.set(card.position.x, card.position.y + 0.88, card.position.z);
    });
  }

  // ------------------------------------------------------------------
  // Playback
  // ------------------------------------------------------------------

  /**
   * Play the step's leg: move the actor along its route, run the arrival
   * transformation, then any follow-up legs, then settle.
   */
  playStep(step: JourneyStep, reducedMotion: boolean): void {
    const plan = planStep(step);
    this.setStepVisual(step.id);
    this.showLegGlow(plan);

    const finish = () => {
      this.hideLegGlow();
      this.onSettled?.();
    };

    if (reducedMotion) {
      this.snapTokensToStep(step);
      this.applyArrival(plan, finish, true);
      return;
    }

    this.prepareFromState(step);
    const actor = this.actorObject(step);
    if (!actor) {
      this.applyArrival(plan, () => this.runFollowUps(plan, finish), false);
      return;
    }

    actor.visible = true;
    const legs = plan.legs.map((leg, legIndex) => {
      const points = leg.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      // Start cleanly from wherever the token currently is.
      if (legIndex === 0) points[0].copy(actor.position);
      return points;
    });

    const runLegs = (index: number): void => {
      if (index >= legs.length) {
        this.applyArrival(plan, () => this.runFollowUps(plan, finish), false);
        return;
      }
      this.tweenAlong(actor, legs[index], () => runLegs(index + 1));
    };
    runLegs(0);
  }

  /**
   * Restore the actor's pre-arrival look so the leg can show the
   * transformation happening on arrival (e.g. document → chunk cards).
   */
  private prepareFromState(step: JourneyStep): void {
    switch (step.id) {
      case 'doc-chunks':
        this.docCard.visible = true;
        this.chunkCards.visible = false;
        this.chunkBadges.visible = false;
        break;
      case 'doc-embed':
        this.docCard.visible = false;
        this.chunkCards.visible = true;
        this.chunkBadges.visible = false;
        break;
      case 'doc-store':
        this.docCard.visible = false;
        this.chunkCards.visible = true;
        this.chunkBadges.visible = true;
        if (this.chunkMode === 'just-right') this.layoutChunkBadges();
        break;
      case 'q-search':
        this.retrievedGroup.visible = false;
        break;
      case 'q-rank':
        this.retrievedGroup.visible = true;
        break;
      case 'q-answer':
        this.answerGroup.visible = false;
        this.retrievedGroup.visible = true;
        break;
      default:
        break;
    }
  }

  private actorObject(step: JourneyStep): THREE.Object3D | null {
    if (step.chapterId === 'document') return this.documentToken;
    if (step.id === 'q-rank') return null; // cards sort themselves in the tray
    return this.questionToken;
  }

  /** Tween an object through a polyline at constant speed. */
  private tweenAlong(obj: THREE.Object3D, points: THREE.Vector3[], onDone: () => void): void {
    if (points.length < 2) {
      onDone();
      return;
    }
    let remaining = onDone;
    for (let i = points.length - 1; i >= 1; i--) {
      const from = points[i - 1].clone();
      const to = points[i].clone();
      const dist = from.distanceTo(to);
      const dur = Math.max(120, (dist / TOKEN_SPEED) * 1000);
      const next = remaining;
      remaining = () => this.addTween(obj, from, to, dur, next);
    }
    remaining();
  }

  private addTween(
    obj: THREE.Object3D,
    from: THREE.Vector3,
    to: THREE.Vector3,
    dur: number,
    onDone?: () => void
  ): void {
    obj.position.copy(from);
    this.tweens.push({
      obj,
      from,
      to,
      t: 0,
      dur,
      delay: 0,
      onDone,
    });
  }

  /** Follow-up legs: cards sliding out of the cabinet toward the tray. */
  private runFollowUps(plan: StepPlan, finish: () => void): void {
    if (plan.followUpLegs.length === 0 || this.retrievedCards.length === 0) {
      finish();
      return;
    }
    const leg = plan.followUpLegs[0].map((p) => new THREE.Vector3(p.x, p.y, p.z));
    let pending = this.retrievedCards.length;
    this.retrievedCards.forEach((card, i) => {
      const points = leg.map((p, index) => {
        const v = p.clone();
        if (index === 0) {
          // Start from wherever the card currently sits (cabinet spread).
          v.copy(card.position);
        } else if (index === leg.length - 1) {
          // Each card lands on its own tray slot.
          const slot = this.traySlot(i, this.retrievedCards.length);
          v.set(slot.x + (i % 2 ? 0.1 : -0.1), slot.y, slot.z);
        }
        return v;
      });
      const done = () => {
        pending -= 1;
        if (pending <= 0) finish();
      };
      // Stagger each card slightly so they slide out one after another.
      this.tweenAlongDelayed(card, points, 140 * i, done);
    });
  }

  private tweenAlongDelayed(
    obj: THREE.Object3D,
    points: THREE.Vector3[],
    delayMs: number,
    onDone: () => void
  ): void {
    if (points.length < 2) {
      onDone();
      return;
    }
    let remaining = onDone;
    for (let i = points.length - 1; i >= 1; i--) {
      const from = points[i - 1].clone();
      const to = points[i].clone();
      const dist = from.distanceTo(to);
      const dur = Math.max(120, (dist / TOKEN_SPEED) * 1000);
      const next = remaining;
      // Only the first segment of the chain waits for the stagger delay.
      remaining = () => {
        this.tweens.push({
          obj,
          from,
          to,
          t: 0,
          dur,
          delay: i === 1 ? delayMs : 0,
          onDone: next,
        });
      };
    }
    remaining();
  }

  /** What the actor becomes when it reaches its destination. */
  private applyArrival(
    plan: StepPlan,
    done: () => void,
    instant: boolean
  ): void {
    const finishNow = () => done();
    switch (plan.arrival) {
      case 'split':
        this.docCard.visible = false;
        this.chunkCards.visible = true;
        this.chunkBadges.visible = false;
        this.layoutChunkCards();
        finishNow();
        break;
      case 'badge':
        this.chunkBadges.visible = true;
        this.layoutChunkBadges();
        finishNow();
        break;
      case 'store':
        this.ensureDocumentStored();
        finishNow();
        break;
      case 'pull':
        this.retrievedGroup.visible = true;
        if (instant || this.retrievedCards.length === 0) {
          this.layoutRetrievedSlots();
        } else {
          // Cards start packed inside the cabinet, then slide out on the
          // follow-up leg toward the sorting tray.
          const n = this.retrievedCards.length;
          this.retrievedCards.forEach((card, i) => {
            card.position.set(
              0.2 + (i - (n - 1) / 2) * 0.22,
              1.35 + (i % 2) * 0.12,
              3.55 + (i % 3) * 0.12
            );
            card.rotation.set(0, 0, 0);
          });
        }
        finishNow();
        break;
      case 'rank':
        if (instant || this.retrievedCards.length === 0) {
          this.layoutRetrievedSlots();
          this.rankBadges.forEach((badge) => {
            badge.visible = true;
          });
          finishNow();
          break;
        }
        this.rankCards(done);
        break;
      case 'prompt':
        if (instant || this.retrievedCards.length === 0) {
          this.moveCardsToPrompt(true);
          this.answerGroup.visible = true;
          this.layoutAnswer();
          finishNow();
          break;
        }
        this.moveCardsToPrompt(false, () => {
          window.setTimeout(() => {
            this.answerGroup.visible = true;
            this.layoutAnswer();
          }, 400);
          done();
        });
        break;
      default:
        finishNow();
        break;
    }
  }

  /** Sorting pass: cards hop into rank order and earn their badges. */
  private rankCards(done: () => void): void {
    const n = this.retrievedCards.length;
    let pending = n;
    const allDone = () => {
      pending -= 1;
      if (pending <= 0) {
        this.layoutRetrievedSlots();
        this.rankBadges.forEach((badge) => {
          badge.visible = true;
        });
        done();
      }
    };
    this.retrievedCards.forEach((card, i) => {
      const target = this.retrievedAligned ? this.traySlot(i, n) : card.position.clone();
      const mid = card.position.clone();
      mid.y += 0.55;
      const dist = card.position.distanceTo(target);
      const dur = Math.max(350, (dist / TOKEN_SPEED) * 1000);
      // Two-step hop: up, then onto the slot.
      this.tweens.push({
        obj: card,
        from: card.position.clone(),
        to: mid,
        t: 0,
        dur: dur * 0.4,
        delay: 0,
        onDone: () => {
          this.tweens.push({
            obj: card,
            from: mid,
            to: target,
            t: 0,
            dur: dur * 0.6,
            delay: 60 * i,
            onDone: allDone,
          });
        },
      });
      const badge = this.rankBadges[i];
      if (badge && this.retrievedAligned) {
        badge.visible = true;
        this.tweens.push({
          obj: badge,
          from: badge.position.clone(),
          to: new THREE.Vector3(target.x, target.y + 0.88, target.z),
          t: 0,
          dur,
          delay: 60 * i,
          onDone: () => undefined,
        });
      }
    });
    if (n === 0) done();
  }

  /** Move ranked cards onto the writer's prompt stack. */
  private moveCardsToPrompt(instant: boolean, onDone?: () => void): void {
    const anchor = this.promptAnchor();
    const n = this.retrievedCards.length;
    let pending = n;
    const allDone = () => {
      pending -= 1;
      if (pending <= 0) onDone?.();
    };
    this.retrievedCards.forEach((card, i) => {
      const target = anchor.clone();
      target.x += (i - (n - 1) / 2) * 0.28;
      target.z += (i % 2) * 0.12;
      const badge = this.rankBadges[i];
      if (instant) {
        card.position.copy(target);
        card.rotation.set(0, 0, 0);
        if (badge) badge.position.set(target.x, target.y + 0.88, target.z);
        allDone();
        return;
      }
      const from = card.position.clone();
      const dist = from.distanceTo(target);
      const dur = Math.max(300, (dist / TOKEN_SPEED) * 1000);
      this.tweens.push({
        obj: card,
        from,
        to: target,
        t: 0,
        dur,
        delay: 90 * i,
        onDone: allDone,
      });
      if (badge) {
        this.tweens.push({
          obj: badge,
          from: badge.position.clone(),
          to: new THREE.Vector3(target.x, target.y + 0.88, target.z),
          t: 0,
          dur,
          delay: 90 * i,
          onDone: () => undefined,
        });
      }
    });
    if (n === 0) onDone?.();
  }

  private promptAnchor(): THREE.Vector3 {
    const slot = this.stations.get('writer')?.group.userData.promptSlot as THREE.Object3D | undefined;
    if (slot) {
      return slot.getWorldPosition(new THREE.Vector3());
    }
    return new THREE.Vector3(WRITER_POS.x + 0.9, 1.6, WRITER_POS.z + 0.2);
  }

  // ------------------------------------------------------------------
  // Highlighting, overview, glow
  // ------------------------------------------------------------------

  setActiveStation(stationId: string | null, chapterId: ChapterId | null): void {
    for (const station of this.stations.values()) {
      const active = station.id === stationId;
      station.ring.visible = active && !this.overviewMode;
      if (active && chapterId) {
        (station.ring.material as THREE.MeshBasicMaterial).color.setHex(chapterTint(chapterId));
      }
      this.setStationDimmed(station, !active && !this.overviewMode);
    }
  }

  private setStationDimmed(station: Station, dimmed: boolean): void {
    if (station.dimmed === dimmed) return;
    station.dimmed = dimmed;
    station.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material;
      if (!(material instanceof THREE.MeshStandardMaterial)) return;
      if (dimmed) {
        if (object.userData.baseColor === undefined) {
          object.userData.baseColor = material.color.getHex();
        }
        const base = new THREE.Color(object.userData.baseColor as number);
        material.color.copy(base).multiplyScalar(0.55);
      } else if (object.userData.baseColor !== undefined) {
        material.color.setHex(object.userData.baseColor as number);
      }
    });
  }

  setOverview(on: boolean): void {
    this.overviewMode = on;
    this.routesGroup.visible = on;
    if (on) {
      for (const station of this.stations.values()) {
        station.ring.visible = false;
        this.setStationDimmed(station, false);
      }
      this.hideLegGlow();
    }
  }

  private showLegGlow(plan: StepPlan): void {
    this.hideLegGlow();
    const leg = plan.legs[plan.legs.length - 1];
    if (!leg || leg.length < 2) return;
    const points = leg.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(points);
    const geometry = new THREE.TubeGeometry(curve, 32, 0.05, 8);
    const material = new THREE.MeshBasicMaterial({
      color: chapterTint(plan.chapterId as ChapterId),
      transparent: true,
      opacity: 0.65,
    });
    this.legGlow = new THREE.Mesh(geometry, material);
    this.group.add(this.legGlow);
  }

  private hideLegGlow(): void {
    if (this.legGlow) {
      this.group.remove(this.legGlow);
      this.legGlow.geometry.dispose();
      (this.legGlow.material as THREE.Material).dispose();
      this.legGlow = null;
    }
  }

  // ------------------------------------------------------------------
  // Frame update
  // ------------------------------------------------------------------

  update(dt: number): void {
    this.clock += dt;
    // Advance tweens.
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tween = this.tweens[i];
      if (tween.delay > 0) {
        tween.delay -= dt * 1000;
        continue;
      }
      tween.t += dt;
      const k = Math.min(1, tween.t / tween.dur);
      const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      tween.obj.position.lerpVectors(tween.from, tween.to, eased);
      if (k >= 1) {
        this.tweens.splice(i, 1);
        tween.onDone?.();
      }
    }

    // Pulse the active station ring and route glow — the only ambient motion.
    for (const station of this.stations.values()) {
      if (station.ring.visible) {
        const pulse = 1 + Math.sin(this.clock * 3.2) * 0.05;
        station.ring.scale.set(pulse, pulse, 1);
      }
    }
    if (this.legGlow) {
      const material = this.legGlow.material as THREE.MeshBasicMaterial;
      material.opacity = 0.45 + Math.sin(this.clock * 4) * 0.2;
    }
    // Capture the resting height once motion ends, then hover gently.
    const actor = this.currentActor();
    const animating = this.tweens.length > 0;
    if (this.wasAnimating && !animating && actor) {
      actor.userData.baseY = actor.position.y;
    }
    this.wasAnimating = animating;
    if (actor && !animating) {
      const baseY = (actor.userData.baseY as number | undefined) ?? actor.position.y;
      actor.userData.baseY = baseY;
      actor.position.y = baseY + Math.sin(this.clock * 2) * 0.04;
    }
  }

  private currentActor(): THREE.Object3D | null {
    if (!this.currentStepId) return null;
    const step = getStepById(this.currentStepId);
    if (!step) return null;
    return this.actorObject(step);
  }

  /** World position the DOM callout should pin to. */
  calloutAnchor(): Vec3 | null {
    const actor = this.currentActor();
    if (!actor || !actor.visible) {
      const step = this.currentStepId ? getStepById(this.currentStepId) : undefined;
      if (step) return STATION_POS[step.stationId];
      return null;
    }
    const pos = actor.position;
    return v3(pos.x, pos.y + 1.5, pos.z);
  }
}
