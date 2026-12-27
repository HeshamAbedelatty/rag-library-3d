import type { ChapterId } from '../data/journey';
import type { VectorPickInfo } from './embedSpace';

/** Everything the scene needs to render the current journey state. */
export interface JourneySceneState {
  stepId: string;
  chapterId: ChapterId;
  scenarioIndex: number;
  /** Per-step toggle selections, keyed by step id. */
  selections: Record<string, number[]>;
  overview: boolean;
}

export interface JourneySceneCallbacks {
  onError: (message: string) => void;
  onRecovered: () => void;
  /** A station mesh was clicked — jump to its step. */
  onStationClick?: (stepId: string) => void;
  /** A vector-space point was tapped — show its chunk text and numbers. */
  onVectorSelect?: (pick: VectorPickInfo) => void;
  /** The current leg's token animation finished travelling. */
  onLegSettled?: () => void;
}

export interface WalkthroughScene {
  /** Push the whole computed journey state; the scene decides what animates. */
  applyState(state: JourneySceneState): void;
  /** Re-run the current step's leg animation from where the token is. */
  replayLeg(): void;
  /** Re-centre the camera on the current step (or the overview). */
  resetCamera(): void;
  /** Highlight a vector-space point picked from the guide (null clears). */
  selectVector?(index: number | null): void;
}
