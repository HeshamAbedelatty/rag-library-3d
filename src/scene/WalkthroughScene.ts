import type { ChapterId } from '../data/journey';

/** Everything the scene needs to render the current journey state. */
export interface JourneySceneState {
  stepId: string;
  chapterId: ChapterId;
  scenarioIndex: number;
  /** Per-step toggle selections, keyed by step id. */
  selections: Record<string, number[]>;
  overview: boolean;
}

export interface CalloutAnchor {
  /** Pixel position inside the scene viewport. */
  x: number;
  y: number;
  visible: boolean;
}

export interface JourneySceneCallbacks {
  onError: (message: string) => void;
  onRecovered: () => void;
  /** A station mesh was clicked — jump to its step. */
  onStationClick?: (stepId: string) => void;
  /** The current leg's token animation finished travelling. */
  onLegSettled?: () => void;
  /** The DOM callout anchor moved (throttled by the scene). */
  onCalloutAnchor?: (anchor: CalloutAnchor) => void;
}

export interface WalkthroughScene {
  /** Push the whole computed journey state; the scene decides what animates. */
  applyState(state: JourneySceneState): void;
  /** Re-run the current step's leg animation from where the token is. */
  replayLeg(): void;
  /** Re-centre the camera on the current step (or the overview). */
  resetCamera(): void;
}
