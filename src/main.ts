import './styles/main.css';
import { projectConfig } from './projectConfig';
import { WalkthroughStore } from './state/walkthroughStore';
import { WalkthroughUI } from './ui/WalkthroughUI';

document.documentElement.lang = projectConfig.language;
document.documentElement.dir = projectConfig.direction;

const canvas = document.querySelector<HTMLCanvasElement>('#library-canvas');
const viewport = document.querySelector<HTMLElement>('#scene-viewport');
if (!canvas || !viewport) {
  throw new Error('Required scene elements not found');
}

const store = new WalkthroughStore();
const ui = new WalkthroughUI(store);
let sceneAttached = false;

void import('./scene/LibrarySceneController')
  .then(({ LibrarySceneController }) => {
    const sceneController = new LibrarySceneController(canvas, viewport, {
      onError: (message) => ui.handleSceneError(message),
      onRecovered: () => {
        if (sceneAttached) ui.handleSceneRecovered();
      },
      onStationClick: (stepId) => ui.goToStepById(stepId),
      onLegSettled: () => ui.handleLegSettled(),
      onCalloutAnchor: (anchor) => ui.handleCalloutAnchor(anchor),
    });

    if (sceneController.isAvailable()) {
      sceneAttached = true;
      ui.attachScene(sceneController);
      ui.handleSceneRecovered();
    }
  })
  .catch((error: unknown) => {
    const detail = error instanceof Error ? error.message : 'The 3D scene could not load.';
    ui.handleSceneError(`Could not load the 3D scene: ${detail}`);
  });
