import './styles/main.css';
import { projectConfig } from './projectConfig';
import { LibrarySceneController } from './scene/LibrarySceneController';
import { WalkthroughStore } from './state/walkthroughStore';
import { WalkthroughUI } from './ui/WalkthroughUI';

document.documentElement.lang = projectConfig.language;
document.documentElement.dir = projectConfig.direction;

const canvas = document.querySelector<HTMLCanvasElement>('#library-canvas');
const viewport = document.querySelector<HTMLElement>('#scene-viewport');
const errorPanel = document.querySelector<HTMLElement>('#webgl-error');
if (!canvas || !viewport || !errorPanel) {
  throw new Error('Required application elements not found');
}

const store = new WalkthroughStore();
let ui: WalkthroughUI | null = null;

const sceneController = new LibrarySceneController(canvas, viewport, {
  onError: (message) => {
    errorPanel.hidden = false;
    errorPanel.textContent = `${message} You can still read the complete walkthrough on the left.`;
  },
  onRecovered: () => {
    errorPanel.hidden = true;
  },
  onPropClick: (partId) => {
    ui?.showPropPopover(partId);
  },
});

ui = new WalkthroughUI(store, sceneController);
