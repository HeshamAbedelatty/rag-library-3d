import type { JourneyStep } from '../data/journey';
import {
  RETRIEVAL_LEG,
  STATION_POS,
  STEP_WAYPOINTS,
  cabinetFocus,
  focusForStation,
  indexingFocus,
  vectorSpaceFocus,
} from './layout';
import type { Vec3 } from './layout';

export type ArrivalKind =
  | 'none'
  | 'split'
  | 'badge'
  | 'store'
  | 'pull'
  | 'rank'
  | 'prompt'
  | 'answer';

export interface StepPlan {
  stepId: string;
  chapterId: string;
  stationId: string;
  actor: string;
  /** Polyline legs the actor travels; the first point is where it starts. */
  legs: Vec3[][];
  /** What happens when the actor reaches its destination. */
  arrival: ArrivalKind;
  /** Extra legs played after the main arrival (e.g. cards pulled from the cabinet). */
  followUpLegs: Vec3[][];
  focus: { position: Vec3; lookAt: Vec3 };
  /** Roughly how long the whole leg sequence takes, in milliseconds. */
  durationMs: number;
}

function legDuration(leg: Vec3[]): number {
  let distance = 0;
  for (let i = 1; i < leg.length; i++) {
    const a = leg[i - 1];
    const b = leg[i];
    distance += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  // ~3.2 units per second, clamped so legs stay readable but snappy.
  return Math.min(2600, Math.max(900, (distance / 3.2) * 1000));
}

/**
 * Pure motion planner: given a journey step, compute which actor moves,
 * along which route, what it becomes on arrival, and where the camera
 * should look. No Three.js or DOM dependencies — safe for unit tests.
 */
export function planStep(step: JourneyStep): StepPlan {
  const waypoints = STEP_WAYPOINTS[step.id] ?? [STATION_POS[step.stationId], STATION_POS[step.stationId]];
  const legs: Vec3[][] = [];
  const followUpLegs: Vec3[][] = [];
  let arrival: ArrivalKind = 'none';

  switch (step.id) {
    case 'doc-intake':
      legs.push([...waypoints]);
      arrival = 'none';
      break;
    case 'doc-chunks':
      legs.push([...waypoints]);
      arrival = 'split';
      break;
    case 'doc-embed':
      legs.push([...waypoints]);
      arrival = 'badge';
      break;
    case 'doc-store':
      legs.push([...waypoints]);
      arrival = 'store';
      break;
    case 'q-arrive':
      legs.push([...waypoints]);
      arrival = 'none';
      break;
    case 'q-search':
      legs.push([...waypoints]);
      arrival = 'pull';
      followUpLegs.push([...RETRIEVAL_LEG]);
      break;
    case 'q-rank':
      legs.push([...waypoints]);
      arrival = 'rank';
      break;
    case 'q-answer':
      legs.push([...waypoints]);
      arrival = 'prompt';
      break;
    default:
      legs.push([...waypoints]);
  }

  // Indexing stops share one front-facing camera; doc-embed keeps the
  // wider vector-space frame so the points stay visible.
  const focus =
    step.chapterId === 'document'
      ? step.stationId === 'embedding'
        ? vectorSpaceFocus()
        : indexingFocus(step.stationId)
      : step.stationId === 'cabinet'
        ? cabinetFocus()
        : focusForStation(step.stationId);

  const durationMs =
    legs.reduce((sum, leg) => sum + legDuration(leg), 0) +
    followUpLegs.reduce((sum, leg) => sum + legDuration(leg), 0);

  return {
    stepId: step.id,
    chapterId: step.chapterId,
    stationId: step.stationId,
    actor: step.actor,
    legs: legs.filter((leg) => leg.length >= 2),
    arrival,
    followUpLegs: followUpLegs.filter((leg) => leg.length >= 2),
    focus,
    durationMs: Number.isFinite(durationMs) ? durationMs : 1200,
  };
}
