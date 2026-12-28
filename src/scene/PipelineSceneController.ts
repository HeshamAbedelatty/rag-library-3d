import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { PipelineRoom } from './components/PipelineRoom';
import { JourneyWorld } from './world/JourneyWorld';
import { planStep } from './journeyPlan';
import { getStepById } from '../data/journey';
import type { ChapterId } from '../data/journey';
import { STATION_CARDS } from '../data/stationMeta';
import { OVERVIEW_CAMERA, chapterTint } from './layout';
import type { Vec3 } from './layout';
import type {
  JourneySceneCallbacks,
  JourneySceneState,
  WalkthroughScene,
} from './WalkthroughScene';

const CAMERA_MS = 700;

interface CameraTween {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromLook: THREE.Vector3;
  toLook: THREE.Vector3;
  t: number;
  dur: number;
}

export class PipelineSceneController implements WalkthroughScene {
  private renderer: THREE.WebGLRenderer | null = null;
  private css2dRenderer: CSS2DRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private frameId: number | null = null;
  private world: JourneyWorld | null = null;
  private canvasVisible = true;

  private currentState: JourneySceneState | null = null;
  private hasPlayedStep = false;
  private cameraTween: CameraTween | null = null;
  private pointerStart: { x: number; y: number } | null = null;
  private hoveredStationId: string | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private available = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly container: HTMLElement,
    private readonly callbacks: JourneySceneCallbacks
  ) {
    this.canvas.addEventListener('pointerdown', (event) => {
      this.pointerStart = { x: event.clientX, y: event.clientY };
    });
    this.canvas.addEventListener('pointerup', (event) => this.handleStationClick(event));
    this.canvas.addEventListener('pointermove', (event) => this.handleHover(event));
    this.canvas.addEventListener('pointerleave', () => this.applyHoverHighlight(null));
    this.initialize();
  }

  isAvailable(): boolean {
    return this.available;
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    );
  }

  private isPortraitViewport(): boolean {
    return this.container.clientWidth < this.container.clientHeight;
  }

  private setPointerFromEvent(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  private findStationId(object: THREE.Object3D): string | null {
    let current: THREE.Object3D | null = object;
    while (current) {
      if (current.userData.stationId) return current.userData.stationId as string;
      current = current.parent;
    }
    return null;
  }

  private raycastStations(event: PointerEvent): string | null {
    if (!this.camera || !this.world) return null;
    this.setPointerFromEvent(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.world.stationsGroup, true);
    for (const hit of hits) {
      let blocked = false;
      let current: THREE.Object3D | null = hit.object;
      while (current) {
        if (!current.visible) {
          blocked = true;
          break;
        }
        current = current.parent;
      }
      if (blocked) continue;
      const stationId = this.findStationId(hit.object);
      if (stationId) return stationId;
    }
    return null;
  }

  /**
   * Nearest-hit raycast for vector-space points. Returns the embed index of
   * the closest vector point, or null when station geometry is nearer.
   */
  private raycastVectorIndex(event: PointerEvent): number | null {
    if (!this.camera || !this.world) return null;
    this.setPointerFromEvent(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.world.stationsGroup, true);
    for (const hit of hits) {
      let blocked = false;
      let current: THREE.Object3D | null = hit.object;
      while (current) {
        if (!current.visible) {
          blocked = true;
          break;
        }
        current = current.parent;
      }
      if (blocked) continue;
      // Floating labels never select or occlude — only solid geometry counts.
      if (hit.object instanceof THREE.Sprite) continue;
      const index = hit.object.userData.embedIndex;
      if (typeof index === 'number') return index;
      // Anything else belonging to a station occludes the points behind it.
      if (this.findStationId(hit.object)) return null;
    }
    return null;
  }

  private handleHover(event: PointerEvent): void {
    if (this.raycastVectorIndex(event) !== null) {
      this.canvas.style.cursor = 'pointer';
      this.applyHoverHighlight(null);
      return;
    }
    const stationId = this.raycastStations(event);
    this.canvas.style.cursor = stationId ? 'pointer' : '';
    this.applyHoverHighlight(stationId);
  }

  private applyHoverHighlight(stationId: string | null): void {
    if (stationId === this.hoveredStationId) return;
    this.hoveredStationId = stationId;
    const overview = this.currentState?.overview === true;
    this.world?.stationsGroup.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.userData.isStationRing) return;
      const owner = this.findStationId(object);
      const material = object.material as THREE.MeshBasicMaterial;
      const isHovered = owner === stationId;
      const isActive = owner === this.activeStationId && !overview;
      object.visible = isHovered || isActive;
      if (isHovered) {
        material.color.setHex(0xfbbf24);
      } else if (owner === this.activeStationId && this.activeChapterId) {
        material.color.setHex(chapterTint(this.activeChapterId));
      }
    });
  }

  private activeStationId: string | null = null;
  private activeChapterId: ChapterId | null = null;

  private handleStationClick(event: PointerEvent): void {
    if (!this.pointerStart || !this.world) return;
    if (
      Math.abs(event.clientX - this.pointerStart.x) > 6 ||
      Math.abs(event.clientY - this.pointerStart.y) > 6
    ) {
      return;
    }
    const vectorIndex = this.raycastVectorIndex(event);
    if (vectorIndex !== null) {
      const pick = this.world.getVectorPick(vectorIndex);
      if (pick) this.callbacks.onVectorSelect?.(pick);
      return;
    }
    const stationId = this.raycastStations(event);
    if (!stationId) return;
    const stepId = STATION_CARDS[stationId as keyof typeof STATION_CARDS]?.stepId;
    if (stepId) this.callbacks.onStationClick?.(stepId);
  }

  // ------------------------------------------------------------------
  // WalkthroughScene interface
  // ------------------------------------------------------------------

  applyState(state: JourneySceneState): void {
    this.currentState = state;
    if (!this.world || !this.scene) return;

    const stepChanged =
      !this.hasPlayedStep ||
      state.stepId !== this.lastStepId ||
      state.chapterId !== this.lastChapterId;
    this.lastStepId = state.stepId;
    this.lastChapterId = state.chapterId;

    this.world.setScenario(state.scenarioIndex);
    this.world.setSelections(state.selections);

    if (state.overview) {
      this.world.setOverview(true);
      this.world.setActiveStation(null, null);
      this.activeStationId = null;
      this.activeChapterId = null;
      this.moveCamera(OVERVIEW_CAMERA.position, OVERVIEW_CAMERA.lookAt);
      return;
    }

    this.world.setOverview(false);
    const step = getStepById(state.stepId);
    if (!step) return;
    this.activeStationId = step.stationId;
    this.activeChapterId = step.chapterId;
    this.world.setActiveStation(step.stationId, step.chapterId);

    if (stepChanged) {
      this.hasPlayedStep = true;
      this.world.playStep(step, this.prefersReducedMotion());
    } else {
      this.world.setStepVisual(step.id, this.prefersReducedMotion());
    }

    const plan = planStep(step);
    this.moveCamera(plan.focus.position, plan.focus.lookAt);
  }

  private lastStepId: string | null = null;
  private lastChapterId: string | null = null;

  replayLeg(): void {
    if (!this.world || !this.currentState || this.currentState.overview) return;
    const step = getStepById(this.currentState.stepId);
    if (!step) return;
    this.world.playStep(step, this.prefersReducedMotion());
  }

  resetCamera(): void {
    if (!this.currentState) return;
    if (this.currentState.overview) {
      this.moveCamera(OVERVIEW_CAMERA.position, OVERVIEW_CAMERA.lookAt);
      return;
    }
    const step = getStepById(this.currentState.stepId);
    if (!step) return;
    const plan = planStep(step);
    this.moveCamera(plan.focus.position, plan.focus.lookAt);
  }

  selectVector(index: number | null): void {
    this.world?.setVectorSelection(index);
  }

  // ------------------------------------------------------------------
  // Camera
  // ------------------------------------------------------------------

  private moveCamera(position: Vec3, lookAt: Vec3): void {
    if (!this.camera || !this.controls) return;
    const adjusted = new THREE.Vector3(position.x, position.y, position.z);
    const look = new THREE.Vector3(lookAt.x, lookAt.y, lookAt.z);
    if (this.isPortraitViewport()) {
      adjusted.sub(look).multiplyScalar(1.35).add(look);
    }
    if (this.prefersReducedMotion()) {
      this.camera.position.copy(adjusted);
      this.controls.target.copy(look);
      this.controls.update();
      this.cameraTween = null;
      return;
    }
    this.cameraTween = {
      fromPos: this.camera.position.clone(),
      toPos: adjusted,
      fromLook: this.controls.target.clone(),
      toLook: look,
      t: 0,
      dur: CAMERA_MS / 1000,
    };
  }

  // ------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------

  private initialize(): boolean {
    try {
      const gl =
        this.canvas.getContext('webgl2', { antialias: true, alpha: false }) ??
        this.canvas.getContext('webgl', { antialias: true, alpha: false });
      if (!gl) {
        this.callbacks.onError('This browser or device does not support WebGL.');
        return false;
      }
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        context: gl as WebGLRenderingContext,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xf3ede1);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cdb8, 1.7));
      const key = new THREE.DirectionalLight(0xfff7e6, 1.7);
      key.position.set(8, 14, 10);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -16;
      key.shadow.camera.right = 16;
      key.shadow.camera.top = 14;
      key.shadow.camera.bottom = -14;
      key.shadow.camera.far = 50;
      key.shadow.bias = -0.0004;
      this.scene.add(key);
      const fill = new THREE.DirectionalLight(0xdbeafe, 0.5);
      fill.position.set(-10, 8, -6);
      this.scene.add(fill);

      const width = Math.max(this.container.clientWidth, 1);
      const height = Math.max(this.container.clientHeight, 1);
      this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
      this.controls = new OrbitControls(this.camera, this.canvas);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.camera.position.set(
        OVERVIEW_CAMERA.position.x,
        OVERVIEW_CAMERA.position.y,
        OVERVIEW_CAMERA.position.z
      );
      this.controls.target.set(
        OVERVIEW_CAMERA.lookAt.x,
        OVERVIEW_CAMERA.lookAt.y,
        OVERVIEW_CAMERA.lookAt.z
      );
      this.controls.update();
      this.controls.addEventListener('start', () => {
        this.cameraTween = null;
      });

      const room = new PipelineRoom();
      this.scene.add(room.group);
      this.world = new JourneyWorld();
      this.world.onSettled = () => this.callbacks.onLegSettled?.();
      this.scene.add(this.world.group);

      // Station rings need to know they are rings for hover tinting.
      this.world.stationsGroup.traverse((object) => {
        if (object instanceof THREE.Mesh && object.geometry instanceof THREE.TorusGeometry) {
          object.userData.isStationRing = true;
        }
      });

      this.scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });

      // Screen-space HTML labels (station names, vector tags, records).
      this.css2dRenderer = new CSS2DRenderer();
      this.css2dRenderer.domElement.className = 'css2d-layer';
      this.container.appendChild(this.css2dRenderer.domElement);

      this.resize();
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
      if (typeof IntersectionObserver !== 'undefined') {
        this.intersectionObserver = new IntersectionObserver((entries) => {
          this.canvasVisible = entries[0]?.isIntersecting !== false;
        });
        this.intersectionObserver.observe(this.container);
      }
      this.canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.stop();
        this.callbacks.onError('The 3D graphics context was lost.');
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        this.needsRender = true;
        this.callbacks.onRecovered();
        this.animate();
      });
      this.animate();
      this.callbacks.onRecovered();
      this.available = true;
      return true;
    } catch (error) {
      this.available = false;
      const detail = error instanceof Error ? error.message : 'Unexpected WebGL error.';
      this.callbacks.onError(`Could not start the 3D scene: ${detail}`);
      return false;
    }
  }

  private needsRender = true;
  private lastFrameTime = 0;

  private resize(): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.css2dRenderer?.setSize(width, height);
    this.needsRender = true;
  }

  resizeNow(): void {
    this.resize();
  }

  // ------------------------------------------------------------------
  // Frame loop
  // ------------------------------------------------------------------

  private animate = (): void => {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.frameId = requestAnimationFrame(this.animate);
    const now = performance.now();
    const dt =
      this.lastFrameTime === 0
        ? 1 / 60
        : Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    if (this.cameraTween && this.controls) {
      const tween = this.cameraTween;
      tween.t += dt;
      const k = Math.min(1, tween.t / tween.dur);
      const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.camera.position.lerpVectors(tween.fromPos, tween.toPos, eased);
      this.controls.target.lerpVectors(tween.fromLook, tween.toLook, eased);
      if (k >= 1) this.cameraTween = null;
    }

    const idle = !this.canvasVisible || this.prefersReducedMotion();
    if (!idle) {
      this.world?.update(dt);
    }
    if (this.controls?.update()) this.needsRender = true;
    if (!idle || this.needsRender || this.cameraTween) {
      this.renderer.render(this.scene, this.camera);
      this.css2dRenderer?.render(this.scene, this.camera);
      this.needsRender = false;
    }
  };

  private stop(): void {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
  }
}
