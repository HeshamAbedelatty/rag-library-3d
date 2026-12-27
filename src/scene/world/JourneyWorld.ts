import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { SCENARIOS } from '../../data/scenarios';
import type { Scenario } from '../../data/scenarios';
import type { ChapterId, JourneyStep } from '../../data/journey';
import { getStepById } from '../../data/journey';
import { getRetrievedCards } from '../../state/scenarioOutcome';
import { buildEmbedItems } from '../embedSpace';
import type { EmbedItem, EmbedMode, VectorPickInfo } from '../embedSpace';
import { planStep } from '../journeyPlan';
import type { StepPlan } from '../journeyPlan';
import {
  STATION_POS,
  STEP_WAYPOINTS,
  VECTOR_SPACE,
  chapterTint,
  v3,
} from '../layout';
import type { Vec3 } from '../layout';
import { box, disposeTree, roundedBox, sphere } from '../components/LibraryProps';
import { htmlLabel } from '../htmlLabels';

const DRAWER_POS = v3(2.4, 1.3, 1.35);
const TRAY_POS = STATION_POS.ranking;
const WRITER_POS = STATION_POS.writer;
const TOKEN_SPEED = 3.4; // world units per second

function clampNum(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface Tween {
  obj: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  delay: number;
  /** Optional uniform scale animation (e.g. a vector point growing in). */
  fromScale?: number;
  toScale?: number;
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
  private promptTimer: number | null = null;

  // Tokens
  private readonly documentToken = new THREE.Group();
  private readonly docCard = new THREE.Group();
  private readonly chunkCards = new THREE.Group();
  private readonly chunkBadges = new THREE.Group();
  private readonly chunkOverlap = new THREE.Group();
  private overlapMaterials: THREE.MeshBasicMaterial[] = [];
  private bladeMesh: THREE.Mesh | null = null;
  private chunkModeChanged = false;
  private readonly questionToken = new THREE.Group();
  private readonly queryBadge = new THREE.Group();
  // Vector space at the embedding station: chunk vectors as clustered points.
  private readonly vectorSpace = new THREE.Group();
  private readonly vectorPoints = new THREE.Group();
  private readonly vectorLinks = new THREE.Group();
  private readonly vectorLabels = new THREE.Group();
  private vectorLinksLine: THREE.LineSegments | null = null;
  private embedLinkMaterial: THREE.LineBasicMaterial | null = null;
  private vectorLinksDimmed = false;
  private embedItems: EmbedItem[] = [];
  // World-space proxy cards flying into the vector space during doc-embed.
  private readonly embedFlight = new THREE.Group();
  private embedDirty = false;
  // Cabinet record cards: one clear row per stored chunk/vector.
  private readonly cabinetRecords = new THREE.Group();
  private cabinetRecordEntries: { card: THREE.Mesh; relevant: boolean; labels: HTMLElement[] }[] = [];
  // Detail objects hidden while the Overview camera shows both routes.
  private readonly overviewDetails: THREE.Object3D[] = [];
  private readonly retrievedGroup = new THREE.Group();
  private readonly retrievedCards: THREE.Group[] = [];
  private readonly answerGroup = new THREE.Group();
  private answerSprite: CSS2DObject | null = null;
  private citationThreads: THREE.Group | null = null;

  // Routes and highlights
  private readonly routesGroup = new THREE.Group();
  private docRoute: THREE.Line | null = null;
  private questionRoute: THREE.Line | null = null;
  private legGlow: THREE.Mesh | null = null;
  private overviewMode = false;

  private chunkMode: EmbedMode = 'just-right';
  private vectorSelectionIndex: number | null = null;

  constructor() {
    this.group.add(this.stationsGroup);
    this.buildStations();
    this.buildRoutes();
    this.buildTokens();
    this.group.add(
      this.documentToken,
      this.questionToken,
      this.retrievedGroup,
      this.answerGroup,
      this.embedFlight
    );
    this.documentToken.position.set(-11.5, 1.35, -6.5);
    this.questionToken.position.set(11.5, 1.35, -6.5);
    this.questionToken.visible = false;
    this.retrievedGroup.visible = false;
    this.answerGroup.visible = false;
    this.overviewDetails.push(
      this.vectorSpace,
      this.chunkOverlap,
      this.docCard,
      this.chunkCards,
      this.chunkBadges,
      this.questionToken,
      this.retrievedGroup,
      this.answerGroup
    );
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
      if (mode !== this.chunkMode) this.chunkModeChanged = true;
      this.chunkMode = mode;
      this.layoutChunkCards();
      this.layoutVectorSpace();
      this.layoutCabinetRecords();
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

  private station(id: string, x: number, z: number, ringRadius = 2.1): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.userData.stationId = id;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.07, 10, 48),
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

  /** Register a detail object (descriptor, grid, icon) hidden in Overview. */
  private detail<T extends THREE.Object3D>(obj: T): T {
    this.overviewDetails.push(obj);
    return obj;
  }

  /**
   * Uniform pipeline console: a plinth, a tinted machine block whose top
   * sits at y ≈ 1.3 (token height), and a floating name label. Returns the
   * group so callers can add station-specific extras.
   */
  private consoleAt(
    group: THREE.Group,
    tint: number,
    opts: { w?: number; d?: number; h?: number } = {}
  ): THREE.Mesh {
    const w = opts.w ?? 2.2;
    const d = opts.d ?? 1.6;
    const h = opts.h ?? 1.0;
    const plinth = roundedBox(w + 0.3, 0.3, d + 0.3, 0x78716c, 0.05);
    plinth.position.y = 0.15;
    group.add(plinth);
    const machine = roundedBox(w, h, d, tint, 0.06);
    machine.position.y = 0.3 + h / 2;
    group.add(machine);
    // A lighter "screen" panel on the machine face makes it read as a node.
    const screen = roundedBox(w * 0.55, h * 0.5, 0.06, 0xf5f5f4, 0.02);
    screen.position.set(0, 0.3 + h / 2, d / 2 + 0.02);
    group.add(screen);
    return machine;
  }

  /** Small one-line descriptor under the station name — hidden in Overview. */
  private stationDetail(group: THREE.Group, text: string, y = 2.0, z = 0): void {
    const label = htmlLabel(text, 'hl-detail');
    label.position.set(0, y, z);
    this.detail(label);
    group.add(label);
  }

  private stationLabel(group: THREE.Group, text: string, x: number, y: number, z: number): void {
    const label = htmlLabel(text, 'hl-station');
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
    const g = this.station('intake', -9, -5);
    this.consoleAt(g, 0x0f766e);
    this.stationLabel(g, 'DOCUMENT IN', 0, 2.75, 0);
    this.stationDetail(g, 'ingest + source metadata');
  }

  private buildChunking(): void {
    const g = this.station('chunking', -4.5, -5);
    this.consoleAt(g, 0x0d9488);
    // Cutter bar that chops the page during the split animation.
    const blade = box(1.7, 0.1, 0.45, 0x94a3b8);
    blade.position.set(0, 1.62, 0);
    g.add(blade);
    const post = box(0.12, 0.4, 0.12, 0x64748b);
    post.position.set(0.85, 1.42, 0);
    g.add(post);
    this.bladeMesh = blade;
    this.stationLabel(g, 'CHUNKER', 0, 2.75, 0);
    this.stationDetail(g, 'split + overlap');
  }

  private buildEmbedding(): void {
    const g = this.station('embedding', 0, -5);
    this.consoleAt(g, 0x6d28d9);
    this.stationLabel(g, 'EMBEDDER', 0, 2.75, 0);
    this.stationDetail(g, 'text → vector');

    // The meaning space lives on its own platform behind this lane —
    // parented to stationsGroup (not the station) so it stays clear of
    // every console and still raycasts for point picking.
    this.vectorSpace.position.copy(VECTOR_SPACE.center);
    const half = VECTOR_SPACE.half;
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(
        new THREE.BoxGeometry(half.x * 2 + 0.8, half.y * 2 + 0.8, half.z * 2 + 0.8)
      ),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.55 })
    );
    this.vectorSpace.add(frame);
    this.vectorPoints.position.set(0, 0, 0);
    this.vectorLinks.position.set(0, 0, 0);
    this.vectorLabels.position.set(0, 0, 0);
    this.vectorSpace.add(this.vectorPoints, this.vectorLinks, this.vectorLabels);
    this.stationsGroup.add(this.vectorSpace);

    const caption = htmlLabel('VECTOR SPACE · illustrative', 'hl-caption');
    caption.name = 'embed-caption';
    caption.position.set(0, half.y + 1.0, 0);
    this.vectorSpace.add(caption);
    this.detail(caption);
  }

  private buildCabinet(): void {
    const g = this.station('cabinet', 2.4, -0.2, 2.7);
    // The shared vector database: a low, wide cabinet both lanes read and
    // write. Kept below station-label height so it never towers over a lane.
    const body = box(5.6, 1.7, 1.9, 0x334155);
    body.position.set(0, 1.05, 0);
    body.castShadow = true;
    g.add(body);
    const plinth = roundedBox(5.9, 0.3, 2.1, 0x78716c, 0.05);
    plinth.position.y = 0.15;
    g.add(plinth);
    const top = roundedBox(5.8, 0.16, 2.0, 0x1e293b, 0.04);
    top.position.set(0, 1.98, 0);
    g.add(top);

    // Record cards: one clear row per stored chunk + vector (rebuilt per
    // scenario and chunk mode by layoutCabinetRecords). Faces the query lane.
    this.cabinetRecords.position.set(0, 0, 1.0);
    g.add(this.cabinetRecords);
    g.userData.contentsGroup = this.cabinetRecords;
    this.detail(this.cabinetRecords);

    // HNSW shortcut layers — the storage-view toggle.
    const shortcuts = new THREE.Group();
    shortcuts.visible = false;
    for (let i = 0; i < 3; i++) {
      const layer = roundedBox(3.6 - i * 0.5, 0.1, 0.5 - i * 0.08, [0x0f766e, 0x14b8a6, 0x67e8f9][i], 0.03);
      layer.position.set(0, 2.35 + i * 0.3, 0.4);
      shortcuts.add(layer);
    }
    const shortcutLabel = htmlLabel('HNSW shortcut layers', 'hl-caption');
    shortcutLabel.position.set(0, 3.45, 0.4);
    shortcuts.add(shortcutLabel);
    g.add(shortcuts);
    g.userData.shortcutsGroup = shortcuts;
    this.detail(shortcuts);

    this.stationLabel(g, 'VECTOR DB', 0, 2.8, 0);
    this.stationDetail(g, 'vectors + payload · shared', 2.3, 1.1);
  }

  private buildQuestionDesk(): void {
    const g = this.station('question', -9, 3.5);
    this.consoleAt(g, 0xd97706);
    this.stationLabel(g, 'QUESTION IN', 0, 2.75, 0);
    this.stationDetail(g, 'the user’s question');
  }

  private buildSearchGateway(): void {
    const g = this.station('search', -4.5, 3.5);
    this.consoleAt(g, 0xea580c, { w: 2.6, d: 1.7 });
    // Query embedding happens here: a small "q → vec" tag on the console.
    const tag = htmlLabel('query → vector', 'hl-note');
    tag.position.set(0, 1.55, 0.4);
    this.detail(tag);
    g.add(tag);
    this.stationLabel(g, 'RETRIEVER', 0, 2.75, 0);
    this.stationDetail(g, 'embed query + search DB');
  }

  private buildRankingTray(): void {
    const g = this.station('ranking', 4.5, 3.5);
    // A low sorting table: retrieved cards rest on the slab at y ≈ 1.15.
    const plinth = roundedBox(3.0, 0.3, 1.7, 0x78716c, 0.05);
    plinth.position.y = 0.15;
    g.add(plinth);
    const slab = roundedBox(2.9, 0.18, 1.6, 0xb45309, 0.05);
    slab.position.y = 1.06;
    g.add(slab);
    const scaleBar = box(2.5, 0.05, 0.08, 0xd97706);
    scaleBar.position.set(0, 1.32, -0.5);
    g.add(scaleBar);
    this.stationLabel(g, 'RERANKER', 0, 2.75, 0);
    this.stationDetail(g, 'score + top-k');
  }

  private buildWriterDesk(): void {
    const g = this.station('writer', 9, 3.5);
    this.consoleAt(g, 0x7c3aed);
    // Prompt-stack slot where the ranked cards land before generation.
    const promptSlot = box(1.1, 0.06, 0.75, 0xfef3c7);
    promptSlot.position.set(0, 1.42, 0.35);
    promptSlot.rotation.y = -0.15;
    g.add(promptSlot);
    g.userData.promptSlot = promptSlot;
    this.stationLabel(g, 'GENERATOR', 0, 2.75, 0);
    this.stationDetail(g, 'prompt → cited answer');
  }

  // ------------------------------------------------------------------
  // Routes (both journeys, shown in overview)
  // ------------------------------------------------------------------

  private buildRoutes(): void {
    // Indexing lane: document enters on the left, ends stored at the DB.
    this.docRoute = this.makeRoute(
      [
        v3(-12, 0.06, -5),
        STATION_POS.intake,
        STATION_POS.chunking,
        STATION_POS.embedding,
        v3(1.2, 0.06, -2.2),
        v3(2.4, 0.06, 1.3),
      ],
      0x0f766e
    );
    // Query lane: question enters on the left, retrieves from the shared
    // DB at centre, then reranks and generates on the right.
    this.questionRoute = this.makeRoute(
      [
        v3(-12, 0.06, 3.5),
        STATION_POS.question,
        STATION_POS.search,
        v3(1.2, 0.06, 2.4),
        v3(2.4, 0.06, 1.3),
        v3(3.4, 0.06, 3.2),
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
    this.chunkOverlap.position.y = 0.1;
    this.chunkOverlap.visible = false;
    this.documentToken.add(this.chunkCards, this.chunkBadges, this.chunkOverlap);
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
    const bubbleLabel = htmlLabel('', 'hl-question');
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
      if (object.name === 'doc-label') {
        this.docCard.remove(object);
        disposeTree(object);
      }
    });
    const docLabel = htmlLabel(scenario.documentLabel, 'hl-doc');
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
    const qLabel = htmlLabel(`“${shortQuestion}”`, 'hl-question');
    qLabel.name = 'bubble-label';
    qLabel.position.set(0, 0.15, 0.17);
    this.questionToken.add(qLabel);

    // Chunk cards and retrieved cards depend on scenario data.
    this.layoutChunkCards();
    this.clearRetrievedCards();
    this.layoutAnswer();
    this.layoutVectorSpace();
    this.layoutCabinetRecords();
    // A scenario swap while parked on the embedding stop replays the flight.
    if (this.currentStepId === 'doc-embed') this.embedDirty = true;
  }

  /** Tag a chunk unit with the transform the fan animation returns to. */
  private tagChunkUnit(unit: THREE.Group): void {
    unit.userData.homePos = unit.position.clone();
    unit.userData.homeRotY = unit.rotation.y;
  }

  /** Rebuild the chunk cards for the current scenario and chunk-size mode. */
  private layoutChunkCards(): void {
    disposeTree(this.chunkCards);
    this.chunkCards.clear();
    const chunks = this.scenario.chunks;
    const n = chunks.length;

    if (this.chunkMode === 'tiny') {
      // Many thin context-starved slivers.
      for (let i = 0; i < n * 2; i++) {
        const unit = new THREE.Group();
        unit.position.set((i - (n * 2 - 1) / 2) * 0.36, 0, (i % 3 - 1) * 0.14);
        unit.rotation.y = (i % 3 - 1) * 0.1;
        const strip = roundedBox(0.3, 0.04, 0.85, 0xfef3c7, 0.015);
        unit.add(strip);
        this.tagChunkUnit(unit);
        this.chunkCards.add(unit);
      }
      this.layoutChunkOverlap();
      return;
    }
    if (this.chunkMode === 'huge') {
      const slabs = Math.max(1, Math.ceil(n / 2));
      for (let i = 0; i < slabs; i++) {
        const unit = new THREE.Group();
        unit.position.set((i - (slabs - 1) / 2) * 1.7, 0, (i % 2) * 0.15);
        const slab = roundedBox(1.5, 0.1, 1.1, 0xfde68a, 0.05);
        unit.add(slab);
        this.tagChunkUnit(unit);
        this.chunkCards.add(unit);
      }
      this.layoutChunkOverlap();
      return;
    }

    // Just right: one overlapping card per chunk with its section label.
    for (let i = 0; i < n; i++) {
      const chunk = chunks[i];
      const unit = new THREE.Group();
      unit.position.set((i - (n - 1) / 2) * 0.72, 0, (i % 2) * 0.1);
      unit.rotation.y = (i - (n - 1) / 2) * 0.05;

      const card = roundedBox(0.95, 0.055, 1.15, i % 2 === 0 ? 0xfef3c7 : 0xf0fdfa, 0.02);
      card.userData.chunkId = chunk.id;
      card.userData.relevant = chunk.relevant;
      unit.add(card);
      const label = htmlLabel(chunk.label, 'hl-chunk');
      label.position.set(0, 0.62, 0);
      unit.add(label);
      if (i < n - 1) {
        const ribbon = roundedBox(0.28, 0.04, 0.35, 0x0f766e, 0.015);
        ribbon.position.set(0.36, 0.02, 0);
        unit.add(ribbon);
      }
      this.tagChunkUnit(unit);
      this.chunkCards.add(unit);
    }
    this.layoutChunkOverlap();
  }

  /**
   * Amber zones over the shared lines between adjacent just-right cards —
   * the overlap that keeps context intact across chunk boundaries.
   */
  private layoutChunkOverlap(): void {
    disposeTree(this.chunkOverlap);
    this.chunkOverlap.clear();
    this.overlapMaterials = [];
    if (this.chunkMode !== 'just-right') return;
    const n = this.scenario.chunks.length;
    const spacing = 0.72;
    const cardWidth = 0.95;
    const overlapWidth = cardWidth - spacing;
    for (let i = 0; i < n - 1; i++) {
      // Overlap zone between adjacent card centres: mid-point of the shared strip.
      const zoneX = (i - (n - 1) / 2) * spacing + spacing / 2;
      const material = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.5,
      });
      const zone = new THREE.Mesh(new THREE.BoxGeometry(overlapWidth, 0.02, 1.02), material);
      this.overlapMaterials.push(material);
      zone.position.set(zoneX, 0.16, 0.04);
      this.chunkOverlap.add(zone);
    }
    const tag = htmlLabel('overlap keeps context', 'hl-note');
    tag.position.set(0, 1.0, 0.15);
    this.chunkOverlap.add(tag);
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
  // Vector space (embedding stop)
  // ------------------------------------------------------------------

  /**
   * Rebuild the meaning-space points, cluster links, and labels for the
   * current scenario and chunking mode. Points start shrunk; the embedding
   * flight (or an instant reveal) grows them.
   */
  private layoutVectorSpace(): void {
    disposeTree(this.vectorPoints);
    this.vectorPoints.clear();
    if (this.vectorLinksLine) {
      this.vectorLinksLine.geometry.dispose();
      (this.vectorLinksLine.material as THREE.Material).dispose();
      this.vectorLinks.remove(this.vectorLinksLine);
      this.vectorLinksLine = null;
    }
    disposeTree(this.vectorLinks);
    this.vectorLinks.clear();
    this.embedLinkMaterial = null;
    disposeTree(this.vectorLabels);
    this.vectorLabels.clear();
    this.vectorLinksDimmed = false;

    this.embedItems = buildEmbedItems(this.scenario, this.chunkMode);
    const clusterMembers = new Map<
      string,
      { point: THREE.Vector3; color: THREE.Color; link: boolean }[]
    >();
    const segments: number[] = [];
    const colors: number[] = [];

    const half = VECTOR_SPACE.half;
    this.embedItems.forEach((item, index) => {
      const color = new THREE.Color(item.color);
      // Item coords are normalized stand-ins; map them into the dedicated
      // platform's interior (local space — the group sits at VECTOR_SPACE).
      const pos = new THREE.Vector3(
        clampNum(item.x / 2.4, -1, 1) * half.x,
        clampNum((item.y - 1.7) / 1.5, -1, 1) * half.y,
        clampNum(item.z / 1.4, -1, 1) * half.z
      );
      const point = sphere(item.radius, item.color, 0.45);
      point.position.copy(pos);
      point.scale.setScalar(0.001);
      point.userData.embedIndex = index;
      // Generous invisible hit sphere so small points stay tappable.
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.3, item.radius * 2.6), 8, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.userData.embedIndex = index;
      point.add(hit);
      this.vectorPoints.add(point);

      // Every point carries its chunk name on a small floating tag. In tiny
      // mode only the inspected point keeps its tag (applyPointTagVisibility).
      const tag = htmlLabel(item.label, 'hl-point');
      tag.center.set(0.5, 1);
      tag.userData.pointIndex = index;
      tag.userData.cluster = item.cluster;
      tag.position.set(pos.x, pos.y + item.radius + 0.18, pos.z);
      this.vectorLabels.add(tag);

      const members = clusterMembers.get(item.cluster) ?? [];
      for (const other of members) {
        if (!item.link || !other.link) continue;
        segments.push(
          other.point.x, other.point.y, other.point.z,
          pos.x, pos.y, pos.z
        );
        colors.push(
          other.color.r, other.color.g, other.color.b,
          color.r, color.g, color.b
        );
      }
      members.push({ point: pos, color, link: item.link });
      clusterMembers.set(item.cluster, members);
    });

    if (segments.length > 0) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      this.embedLinkMaterial = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
      });
      this.vectorLinksLine = new THREE.LineSegments(geometry, this.embedLinkMaterial);
      this.vectorLinks.add(this.vectorLinksLine);
    }

    // One plain-English label per shared meaning cluster (≥2 points), above
    // its centroid — singleton points explain themselves via the pick chips.
    for (const [cluster, members] of clusterMembers) {
      if (members.length < 2) continue;
      const centroid = members
        .reduce((acc, member) => acc.add(member.point), new THREE.Vector3())
        .divideScalar(members.length);
      const label = htmlLabel(cluster, 'hl-cluster');
      label.userData.cluster = cluster;
      label.position.set(centroid.x, Math.min(half.y + 0.2, centroid.y + 0.55), centroid.z);
      this.vectorLabels.add(label);
    }

    this.setEmbedContentVisible(false);
    this.settleStoredVectors();
    this.applyPointTagVisibility();
  }

  /**
   * Tiny chunks produce many near-identical fragments, so only the
   * inspected point keeps its name tag — the rest would collide.
   */
  private applyPointTagVisibility(): void {
    const tiny = this.chunkMode === 'tiny';
    for (const label of this.vectorLabels.children) {
      const obj = label as CSS2DObject;
      const pointIndex = obj.userData.pointIndex as number | undefined;
      if (pointIndex === undefined) continue;
      obj.element.style.visibility =
        tiny && pointIndex !== this.vectorSelectionIndex ? 'hidden' : '';
    }
  }

  private setEmbedContentVisible(visible: boolean): void {
    this.vectorPoints.visible = visible;
    this.vectorLinks.visible = visible;
    this.vectorLabels.visible = visible;
  }

  /** Snap every vector point to full size (used for stored/instant states). */
  private settleStoredVectors(): void {
    for (const point of this.vectorPoints.children) {
      point.scale.setScalar(1);
    }
  }

  /**
   * The flight needs one card per vector point. Every chunk mode produces a
   * matching count (just-right: chunks, tiny: 2× fragments, huge: slabs).
   */
  private canFlyEmbed(): boolean {
    return (
      this.embedItems.length > 0 &&
      this.chunkCards.children.length === this.embedItems.length &&
      this.vectorPoints.children.length === this.embedItems.length
    );
  }

  /** End state of the embedding stop, reached instantly (reduced motion / jumps). */
  private revealEmbedEndState(): void {
    if (this.canFlyEmbed()) {
      this.chunkCards.visible = false;
      this.chunkBadges.visible = false;
      this.chunkOverlap.visible = false;
      this.setEmbedContentVisible(true);
      this.settleStoredVectors();
    } else {
      this.chunkBadges.visible = true;
      if (this.chunkMode === 'just-right') this.layoutChunkBadges();
      this.setEmbedContentVisible(false);
    }
  }

  /** A labelled mini card that carries a chunk into the vector space. */
  private makeEmbedProxy(item: EmbedItem): THREE.Group {
    const proxy = new THREE.Group();
    const card = roundedBox(0.62, 0.05, 0.78, 0xfef3c7, 0.02);
    proxy.add(card);
    const short =
      item.label.length > 16 ? `${item.label.slice(0, 15)}…` : item.label;
    const label = htmlLabel(short, 'hl-point');
    label.center.set(0.5, 1);
    label.position.set(0, 0.55, 0);
    proxy.add(label);
    return proxy;
  }

  /**
   * Chunk cards arc into the vector space and land on their illustrative
   * coordinates; each point grows as its card arrives, then cluster links
   * and labels appear. Falls back to badges when cards don't map 1:1.
   */
  private playEmbeddingFlight(done: () => void): void {
    if (!this.canFlyEmbed()) {
      this.chunkBadges.visible = true;
      if (this.chunkMode === 'just-right') this.layoutChunkBadges();
      this.setEmbedContentVisible(false);
      done();
      return;
    }

    this.setEmbedContentVisible(false);
    this.chunkBadges.visible = false;
    const units = [...this.chunkCards.children];
    const points = [...this.vectorPoints.children];
    let pending = units.length;

    const allDone = () => {
      pending -= 1;
      if (pending > 0) return;
      this.chunkCards.visible = false;
      this.chunkOverlap.visible = false;
      this.setEmbedContentVisible(true);
      done();
    };

    units.forEach((unit, i) => {
      const item = this.embedItems[i];
      const point = points[i];
      if (!item || !point) {
        allDone();
        return;
      }
      const start = new THREE.Vector3();
      unit.getWorldPosition(start);
      const target = new THREE.Vector3();
      point.getWorldPosition(target);
      const mid = start.clone().lerp(target, 0.5);
      mid.y += 1.1;

      const proxy = this.makeEmbedProxy(item);
      this.embedFlight.add(proxy);
      this.tweenAlongDelayed(proxy, [start, mid, target], 130 * i, () => {
        // The card "becomes" its vector: grow the point, retire the proxy.
        this.tweens.push({
          obj: point,
          from: point.position.clone(),
          to: point.position.clone(),
          t: 0,
          dur: 300,
          delay: 0,
          fromScale: 0.001,
          toScale: 1,
          onDone: () => undefined,
        });
        this.embedFlight.remove(proxy);
        disposeTree(proxy);
        allDone();
      });
    });
  }

  private clearEmbedFlight(): void {
    for (const child of [...this.embedFlight.children]) {
      this.embedFlight.remove(child);
      disposeTree(child);
    }
  }

  /**
   * During the question chapter, fade vectors (and their cluster labels)
   * that cannot answer the running question so the relevant ones stand out.
   */
  private applyVectorFocus(dimUnrelated: boolean): void {
    const activeClusters = new Set<string>();
    this.embedItems.forEach((item, index) => {
      const point = this.vectorPoints.children[index] as THREE.Mesh | undefined;
      const material = point?.material as THREE.MeshStandardMaterial | undefined;
      if (!material) return;
      material.transparent = true;
      const active = !dimUnrelated || item.relevant;
      material.opacity = active ? 1 : 0.15;
      if (active) activeClusters.add(item.cluster);
    });
    for (const label of this.vectorLabels.children) {
      const obj = label as CSS2DObject;
      const pointIndex = obj.userData.pointIndex as number | undefined;
      const cluster = obj.userData.cluster as string | undefined;
      // Per-point tags follow their own chunk's relevance; cluster labels
      // stay lit while any member of the cluster can answer.
      const active =
        pointIndex !== undefined
          ? !dimUnrelated || this.embedItems[pointIndex]?.relevant === true
          : !dimUnrelated || (cluster !== undefined && activeClusters.has(cluster));
      obj.element.style.opacity = active ? '1' : '0.15';
    }
    // Stored record cards answer the same relevance question.
    for (const entry of this.cabinetRecordEntries) {
      const material = entry.card.material as THREE.MeshStandardMaterial;
      material.transparent = true;
      material.opacity = !dimUnrelated || entry.relevant ? 1 : 0.15;
      const alpha = material.opacity.toString();
      for (const el of entry.labels) el.style.opacity = alpha;
    }
    this.vectorLinksDimmed = dimUnrelated;
  }

  /** Highlight the inspected vector point (null clears the highlight). */
  setVectorSelection(index: number | null): void {
    this.vectorSelectionIndex = index;
    this.vectorPoints.children.forEach((point, i) => {
      const material = (point as THREE.Mesh).material as THREE.MeshStandardMaterial;
      material.emissive.setHex(i === index ? 0x92400e : 0x000000);
    });
    this.applyPointTagVisibility();
  }

  /** Data for the pick chips/detail card of vector point `index`. */
  getVectorPick(index: number): VectorPickInfo | null {
    const item = this.embedItems[index];
    if (!item) return null;
    return {
      index,
      label: item.label,
      blurb: item.blurb,
      cluster: item.cluster,
      numbers: [...item.numbers],
    };
  }

  // ------------------------------------------------------------------
  // Cabinet records (database stop)
  // ------------------------------------------------------------------

  /**
   * One clear record card per stored chunk: vector bars + section label +
   * source, laid out in a two-column grid on the cabinet front. Rebuilt for
   * the current scenario and chunk mode — tiny mode stores more, smaller
   * records; huge mode stores fewer, blended ones.
   */
  private layoutCabinetRecords(): void {
    disposeTree(this.cabinetRecords);
    this.cabinetRecords.clear();
    this.cabinetRecordEntries = [];

    const items = this.embedItems;
    if (items.length === 0) return;
    const cols = 3;
    const rows = Math.ceil(items.length / cols);
    // Fit the grid inside the low cabinet face (local y ≈ 0.45..1.85): three
    // columns keep the row count down so cards stay readable.
    const maxGridH = 1.4;
    const slotH = Math.min(0.6, maxGridH / rows);
    const cardH = slotH - 0.1;
    const cardW = 1.5;
    const slotW = cardW + 0.24;
    const originX = -((cols - 1) * slotW) / 2;
    const gridMidY = 1.15;
    const originY = gridMidY + ((rows - 1) * slotH) / 2;

    items.forEach((item, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const group = new THREE.Group();
      group.position.set(
        originX + col * slotW,
        originY - row * slotH,
        0
      );

      const card = roundedBox(cardW, cardH, 0.08, index % 2 === 0 ? 0xfef3c7 : 0xfffdf7, 0.03);
      card.userData.relevant = item.relevant;
      group.add(card);

      // Vector glyph: three bars whose heights come from the illustrative
      // vector values — same numbers the pick detail shows.
      for (let bar = 0; bar < 3; bar++) {
        const value = Math.abs(item.numbers[bar] ?? 0);
        const height = Math.min(cardH * 0.7, 0.05 + value * cardH * 0.6);
        const glyph = box(0.07, height, 0.05, item.color);
        glyph.position.set(-0.6 + bar * 0.12, -cardH / 2 + 0.04 + height / 2, 0.07);
        group.add(glyph);
      }

      const label = htmlLabel(item.label, 'hl-record');
      label.element.style.color = item.relevant ? '#0f766e' : '#292524';
      label.position.set(0.18, cardH * 0.22, 0.12);
      group.add(label);

      // Dense grids (tiny mode) shrink cards below readable two-line height —
      // keep just the section label; the source stays in the pick detail.
      const els = [label.element];
      if (cardH >= 0.4) {
        const source = htmlLabel(item.source, 'hl-record-src');
        source.position.set(0.18, -cardH * 0.28, 0.12);
        group.add(source);
        els.push(source.element);
      }

      this.cabinetRecords.add(group);
      this.cabinetRecordEntries.push({ card, relevant: item.relevant, labels: els });
    });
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

  private rankBadges: CSS2DObject[] = [];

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
      const label = htmlLabel(chunk.label, 'hl-chunk');
      if (!aligned) label.element.style.color = '#b91c1c';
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

      const rankBadge = htmlLabel(`${i + 1}`, 'hl-rank');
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
    const sprite = htmlLabel(text, 'hl-answer');
    sprite.element.style.background = bg;
    sprite.element.style.color = fg;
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
  setStepVisual(stepId: string, reducedMotion = false): void {
    this.cancelAnimations();
    const step = getStepById(stepId);
    if (!step) return;
    const previousStepId = this.currentStepId;
    this.currentStepId = stepId;
    const chapter: ChapterId = step.chapterId;
    // Records and vectors count as "stored" from the database stop onward.
    const embedStored = chapter === 'question' || stepId === 'doc-store';

    // Cabinet storage view toggle: record cards vs HNSW shortcut layers.
    const cabinet = this.stations.get('cabinet')?.group;
    if (cabinet) {
      const view = this.selectionFor('doc-store', 0);
      const contents = cabinet.userData.contentsGroup as THREE.Group | undefined;
      const shortcuts = cabinet.userData.shortcutsGroup as THREE.Group | undefined;
      if (contents) contents.visible = embedStored && view !== 'shortcuts';
      if (shortcuts) shortcuts.visible = view === 'shortcuts';
    }

    // The embedding stop looks past the DB at the vector-space platform —
    // fade the cabinet so it doesn't fill the foreground.
    this.setCabinetFade(stepId === 'doc-embed' ? 0.15 : 1);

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
    // Once chunks are stored, the cabinet's record cards represent them —
    // the physical cards only exist during cutting and embedding.
    this.chunkCards.visible = ['doc-chunks', 'doc-embed'].includes(stepId);
    this.chunkBadges.visible = false;
    this.chunkOverlap.visible = this.chunkCards.visible && this.chunkMode === 'just-right';

    // Vector-space contents persist once chunks are embedded: hidden at
    // doc-embed until the flight lands, visible for doc-store onward.
    this.setEmbedContentVisible(embedStored);
    if (embedStored) this.settleStoredVectors();
    // In the question chapter, unrelated vectors fade so the answerable
    // chunk's point stands out (all fade when nothing can answer).
    this.applyVectorFocus(embedStored && chapter === 'question');

    // A scenario swap while parked on the stop replays the embedding flight.
    if (stepId === 'doc-embed' && this.embedDirty) {
      this.embedDirty = false;
      if (reducedMotion) {
        this.revealEmbedEndState();
      } else {
        this.playEmbeddingFlight(() => this.onSettled?.());
      }
    }

    // Changing the chunk size while already on the stop replays the cut.
    if (stepId === 'doc-chunks' && this.chunkModeChanged) {
      this.chunkModeChanged = false;
      if (previousStepId === 'doc-chunks' && this.chunkCards.visible) {
        if (reducedMotion) {
          this.finishChunkOverlap();
        } else {
          this.playChunkingSequence(() => undefined);
        }
      }
    }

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

  /**
   * Fade the whole VECTOR DB station (meshes and HTML labels) — used at the
   * embedding stop so the cabinet doesn't block the vector-space view.
   * Original material values are restored when opacity returns to 1.
   */
  private setCabinetFade(opacity: number): void {
    const group = this.stations.get('cabinet')?.group;
    if (!group) return;
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        const material = object.material as THREE.Material & {
          opacity: number;
          transparent: boolean;
        };
        if (opacity >= 1) {
          const restore = object.userData.fadeRestore as
            | { opacity: number; transparent: boolean }
            | undefined;
          if (restore) {
            material.opacity = restore.opacity;
            material.transparent = restore.transparent;
            object.userData.fadeRestore = undefined;
          }
        } else {
          if (object.userData.fadeRestore === undefined) {
            object.userData.fadeRestore = {
              opacity: material.opacity,
              transparent: material.transparent,
            };
          }
          const base = (
            object.userData.fadeRestore as { opacity: number }
          ).opacity;
          material.transparent = true;
          material.opacity = base * opacity;
        }
      } else if (object instanceof CSS2DObject) {
        object.element.style.opacity = opacity >= 1 ? '' : opacity.toString();
      }
    });
  }

  private makeQueryBadge(mode: string): CSS2DObject {
    const labels: Record<string, string> = {
      hybrid: 'query vector · hybrid',
      dense: 'query vector · dense',
      mismatch: 'query vector · WRONG MODEL',
    };
    const badge = htmlLabel(labels[mode] ?? 'query vector', mode === 'mismatch' ? 'hl-note' : 'hl-badge');
    badge.element.style.color = mode === 'mismatch' ? '#b91c1c' : '#0f766e';
    return badge;
  }

  /** Ensure the document's chunk cards sit in the cabinet drawer. */
  private ensureDocumentStored(): void {
    this.documentToken.position.set(DRAWER_POS.x, DRAWER_POS.y, DRAWER_POS.z);
    this.documentToken.userData.baseY = DRAWER_POS.y;
    this.documentToken.rotation.set(0, 0, 0);
    this.docCard.visible = false;
    // The cabinet's record cards represent the stored chunks from here on;
    // the physical cards shrink away during the filing animation.
    this.chunkCards.visible = false;
    this.chunkBadges.visible = false;
    this.chunkOverlap.visible = false;
  }

  /**
   * Chunk cards shrink into the cabinet as the record grid is already
   * showing — the "stored" end state without a pile of cards on the drawers.
   */
  private fileStoredChunks(done: () => void): void {
    const units = this.chunkCards.children.filter(
      (unit): unit is THREE.Group =>
        unit instanceof THREE.Group && unit.userData.homePos instanceof THREE.Vector3
    );
    if (units.length === 0) {
      this.ensureDocumentStored();
      done();
      return;
    }
    let pending = units.length;
    const allDone = () => {
      pending -= 1;
      if (pending <= 0) {
        this.ensureDocumentStored();
        done();
      }
    };
    units.forEach((unit, i) => {
      this.tweens.push({
        obj: unit,
        from: unit.position.clone(),
        to: new THREE.Vector3(0, 0.15, 0),
        t: 0,
        dur: 480,
        delay: 90 * i,
        fromScale: 1,
        toScale: 0.001,
        onDone: allDone,
      });
    });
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
    this.setStepVisual(step.id, reducedMotion);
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

  /**
   * The chunking-stop money shot: the blade chops the page, chunk cards
   * fan out of a pile, and the shared-line overlap glows amber.
   */
  private playChunkingSequence(done: () => void): void {
    this.chunkOverlap.visible = false;
    this.chopBlade(() => this.fanOutChunkCards(done));
  }

  /** Blade drops onto the page and lifts again (~0.55 s). */
  private chopBlade(done: () => void): void {
    const blade = this.bladeMesh;
    if (!blade) {
      done();
      return;
    }
    const home = blade.position.clone();
    const cut = home.clone();
    cut.y -= 0.22;
    this.tweens.push({
      obj: blade,
      from: home,
      to: cut,
      t: 0,
      dur: 140,
      delay: 0,
      onDone: () => {
        this.tweens.push({
          obj: blade,
          from: cut,
          to: home,
          t: 0,
          dur: 420,
          delay: 0,
          onDone: done,
        });
      },
    });
  }

  /** Cards collapse into a pile, then fan out to their slots — per-mode pacing. */
  private fanOutChunkCards(done: () => void): void {
    const units = this.chunkCards.children.filter(
      (unit): unit is THREE.Group => unit instanceof THREE.Group && unit.userData.homePos instanceof THREE.Vector3
    );
    if (units.length === 0) {
      this.finishChunkOverlap();
      done();
      return;
    }
    const stagger = this.chunkMode === 'tiny' ? 45 : this.chunkMode === 'huge' ? 130 : 85;
    const durBase = this.chunkMode === 'tiny' ? 420 : this.chunkMode === 'huge' ? 780 : 620;
    const pile = new THREE.Vector3(0, 0.55, 0);
    let pending = units.length;
    const finishOne = () => {
      pending -= 1;
      if (pending <= 0) {
        this.finishChunkOverlap();
        done();
      }
    };
    units.forEach((unit, i) => {
      const homePos = unit.userData.homePos as THREE.Vector3;
      const homeRotY = unit.userData.homeRotY as number;
      const start = pile.clone();
      start.x += (((i * 37) % 7) - 3) * 0.03;
      start.z += (((i * 53) % 5) - 2) * 0.03;
      unit.position.copy(start);
      unit.rotation.y = homeRotY;
      const dist = start.distanceTo(homePos);
      const dur = Math.max(300, durBase + dist * 120);
      this.tweens.push({
        obj: unit,
        from: start,
        to: homePos.clone(),
        t: 0,
        dur,
        delay: i * stagger,
        onDone: finishOne,
      });
    });
  }

  private finishChunkOverlap(): void {
    if (this.chunkMode === 'just-right') this.chunkOverlap.visible = true;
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
        if (instant) {
          this.finishChunkOverlap();
          finishNow();
        } else {
          this.playChunkingSequence(finishNow);
        }
        break;
      case 'badge':
        if (instant) {
          this.revealEmbedEndState();
          finishNow();
        } else {
          this.playEmbeddingFlight(finishNow);
        }
        break;
      case 'store':
        if (instant) {
          this.ensureDocumentStored();
          finishNow();
        } else {
          this.fileStoredChunks(finishNow);
        }
        break;
      case 'pull':
        this.retrievedGroup.visible = true;
        if (instant || this.retrievedCards.length === 0) {
          this.layoutRetrievedSlots();
        } else {
          // Cards start packed at the database face, then slide out on the
          // follow-up leg toward the reranker.
          const n = this.retrievedCards.length;
          this.retrievedCards.forEach((card, i) => {
            card.position.set(
              2.4 + (i - (n - 1) / 2) * 0.22,
              1.45 + (i % 2) * 0.12,
              1.55 + (i % 3) * 0.12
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
          this.promptTimer = window.setTimeout(() => {
            this.promptTimer = null;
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
    if (on) this.cancelAnimations();
    this.routesGroup.visible = on;
    // Overview shows only station names + routes: hide tokens, cards,
    // points, labels and record grids so nothing overlaps.
    for (const detail of this.overviewDetails) {
      detail.visible = !on;
    }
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
    // dt arrives in seconds; tween dur/delay are stored in milliseconds.
    const dtMs = dt * 1000;
    // Advance tweens.
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tween = this.tweens[i];
      if (tween.delay > 0) {
        tween.delay -= dtMs;
        continue;
      }
      tween.t += dtMs;
      const k = Math.min(1, tween.t / tween.dur);
      const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      tween.obj.position.lerpVectors(tween.from, tween.to, eased);
      if (tween.toScale !== undefined) {
        tween.obj.scale.setScalar(
          THREE.MathUtils.lerp(tween.fromScale ?? 1, tween.toScale, eased)
        );
      }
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
    if (this.chunkOverlap.visible) {
      const pulse = 0.38 + Math.sin(this.clock * 3) * 0.16;
      for (const material of this.overlapMaterials) {
        material.opacity = pulse;
      }
    }
    if (this.embedLinkMaterial && this.vectorLinks.visible) {
      this.embedLinkMaterial.opacity = this.vectorLinksDimmed
        ? 0.1
        : 0.45 + Math.sin(this.clock * 3) * 0.2;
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

  /** Drop in-flight tweens, proxies, and pending timers so a new step starts clean. */
  private cancelAnimations(): void {
    this.tweens = [];
    this.clearEmbedFlight();
    if (this.promptTimer !== null) {
      window.clearTimeout(this.promptTimer);
      this.promptTimer = null;
    }
  }

}
