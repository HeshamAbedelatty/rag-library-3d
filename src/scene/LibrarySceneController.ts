import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LibraryRoom } from './components/LibraryRoom';
import { CAMERA_POSES, LibraryStageVisuals } from './stages/LibraryStageVisuals';

export interface LibrarySceneCallbacks {
  onError: (message: string) => void;
  onRecovered: () => void;
  onPropClick?: (partId: string) => void;
}

export class LibrarySceneController {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private frameId: number | null = null;
  private stageVisuals: LibraryStageVisuals | null = null;
  private targetPosition = new THREE.Vector3();
  private targetLookAt = new THREE.Vector3();
  private transitioning = false;
  private currentStage = 0;
  private inWholeLibrary = false;
  private pointerStart: { x: number; y: number } | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly container: HTMLElement,
    private readonly callbacks: LibrarySceneCallbacks
  ) {
    this.canvas.addEventListener('pointerdown', (event) => {
      this.pointerStart = { x: event.clientX, y: event.clientY };
    });
    this.canvas.addEventListener('pointerup', (event) => this.handlePropClick(event));
    this.initialize();
  }

  private prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  private isPortraitViewport(): boolean {
    return this.container.clientWidth < this.container.clientHeight;
  }

  private handlePropClick(event: PointerEvent): void {
    if (!this.pointerStart || !this.camera || !this.scene || !this.stageVisuals) return;
    if (Math.abs(event.clientX - this.pointerStart.x) > 6 || Math.abs(event.clientY - this.pointerStart.y) > 6) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.stageVisuals.group, true);
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object;
      let blocked = false;
      let foundPartId: string | undefined;
      while (object) {
        if (!object.visible) {
          blocked = true;
          break;
        }
        if (!foundPartId && object.userData.partId) {
          foundPartId = object.userData.partId as string;
        }
        object = object.parent;
      }
      if (!blocked && foundPartId) {
        this.callbacks.onPropClick?.(foundPartId);
        return;
      }
    }
  }

  setStage(index: number): void {
    this.currentStage = index;
    this.inWholeLibrary = false;
    if (!this.stageVisuals) return;
    this.stageVisuals.setStage(index);
    this.moveCamera(CAMERA_POSES[index][0], CAMERA_POSES[index][1]);
  }

  setStageToggles(stageIndex: number, selections: number[]): void {
    this.stageVisuals?.applyToggles(stageIndex, selections);
  }

  setFailureHighlight(partId: string | null): void {
    this.stageVisuals?.setFailureHighlight(partId);
  }

  showWholeLibrary(): void {
    this.inWholeLibrary = true;
    if (!this.stageVisuals) return;
    this.stageVisuals.setStage(-1);
    this.moveCamera(new THREE.Vector3(13, 10, 22), new THREE.Vector3(0, 1.5, 0));
  }

  resetView(): void {
    if (this.inWholeLibrary) {
      this.showWholeLibrary();
    } else {
      this.setStage(this.currentStage);
    }
  }

  resizeNow(): void {
    this.resize();
  }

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

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xf3ede1);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cdb8, 1.7));
      const key = new THREE.DirectionalLight(0xffffff, 1.6);
      key.position.set(8, 12, 10);
      this.scene.add(key);

      const width = Math.max(this.container.clientWidth, 1);
      const height = Math.max(this.container.clientHeight, 1);
      this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
      this.controls = new OrbitControls(this.camera, this.canvas);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.addEventListener('start', () => {
        this.transitioning = false;
      });

      const room = new LibraryRoom();
      this.scene.add(room.group);
      this.stageVisuals = new LibraryStageVisuals();
      this.scene.add(this.stageVisuals.group);

      this.resize();
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
      this.canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.stop();
        this.callbacks.onError('The 3D graphics context was lost. Please retry or continue reading.');
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        this.callbacks.onRecovered();
        this.animate();
      });
      this.setStage(0);
      this.animate();
      this.callbacks.onRecovered();
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unexpected WebGL error.';
      this.callbacks.onError(`Could not start the 3D scene: ${detail}`);
      return false;
    }
  }

  private resize(): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private moveCamera(position: THREE.Vector3, lookAt: THREE.Vector3): void {
    if (!this.camera || !this.controls) return;
    const adjusted = position.clone();
    if (this.isPortraitViewport()) {
      adjusted.sub(lookAt).multiplyScalar(1.35).add(lookAt);
    }
    this.targetPosition.copy(adjusted);
    this.targetLookAt.copy(lookAt);
    if (this.prefersReducedMotion()) {
      this.camera.position.copy(adjusted);
      this.controls.target.copy(lookAt);
      this.controls.update();
      this.transitioning = false;
    } else {
      this.transitioning = true;
    }
  }

  private animate = (): void => {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.frameId = requestAnimationFrame(this.animate);
    if (this.transitioning && this.controls) {
      this.camera.position.lerp(this.targetPosition, 0.08);
      this.controls.target.lerp(this.targetLookAt, 0.08);
      if (this.camera.position.distanceTo(this.targetPosition) < 0.08) this.transitioning = false;
    }
    this.controls?.update();
    this.renderer.render(this.scene, this.camera);
  };

  private stop(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
  }
}
