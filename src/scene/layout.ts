import type { ChapterId, StationId } from '../data/journey';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** World-space anchor points for every station and token stop. */
export const STATION_POS: Record<StationId, Vec3> = {
  intake: v3(-8, 1.1, -4),
  chunking: v3(-8, 1.2, -0.5),
  embedding: v3(-8, 1.3, 3),
  cabinet: v3(0, 1.6, 3.4),
  question: v3(8, 1.1, -4),
  search: v3(8, 1.3, -0.5),
  ranking: v3(8, 1.1, 2.6),
  writer: v3(9, 1.3, 5.6),
};

/** Where tokens hover while travelling (slightly above desk height). */
export const TOKEN_Y = 1.35;

/** Points tokens travel through, keyed by journey step id. */
export const STEP_WAYPOINTS: Record<string, Vec3[]> = {
  'doc-intake': [v3(-11.5, TOKEN_Y, -6.5), STATION_POS.intake],
  'doc-chunks': [STATION_POS.intake, v3(-8, TOKEN_Y, -2.2), STATION_POS.chunking],
  'doc-embed': [STATION_POS.chunking, v3(-8, TOKEN_Y, 1.2), STATION_POS.embedding],
  'doc-store': [STATION_POS.embedding, v3(-4, TOKEN_Y, 4.2), v3(0, TOKEN_Y, 4.4)],
  'q-arrive': [v3(11.5, TOKEN_Y, -6.5), STATION_POS.question],
  'q-search': [
    STATION_POS.question,
    v3(8, TOKEN_Y, -2.2),
    STATION_POS.search,
    v3(4, TOKEN_Y, 3.4),
    v3(0.9, TOKEN_Y, 4.3),
  ],
  // At ranking time the retrieved cards are already in the tray; this short
  // hop reads as the sorting pass that assigns their rank order.
  'q-rank': [v3(8, TOKEN_Y, 2.0), v3(8, TOKEN_Y + 0.3, 2.6), STATION_POS.ranking],
  // The question token travels from the cabinet (where it searched) to the
  // writer's desk; the ranked cards follow into the prompt stack on arrival.
  'q-answer': [v3(0.9, TOKEN_Y, 4.3), v3(5, TOKEN_Y, 4.6), STATION_POS.writer],
};

/** Waypoints for the cards pulled out of the cabinet during the question journey. */
export const RETRIEVAL_LEG: Vec3[] = [
  v3(0.4, 1.5, 3.6),
  v3(3.5, TOKEN_Y, 3.6),
  v3(6.5, TOKEN_Y, 3.2),
  STATION_POS.ranking,
];

/** Waypoints for the ranked cards moving on to the writer's prompt stack. */
export const PROMPT_LEG: Vec3[] = [
  STATION_POS.ranking,
  v3(8.5, TOKEN_Y, 4.2),
  v3(8.8, 1.5, 5.0),
];

export const OVERVIEW_CAMERA = {
  position: v3(0, 14, 21),
  lookAt: v3(0, 1.2, 1),
};

const CHAPTER_TINT: Record<ChapterId, number> = {
  document: 0x0f766e, // teal
  question: 0xd97706, // amber
};

export function chapterTint(chapterId: ChapterId): number {
  return CHAPTER_TINT[chapterId];
}

/**
 * Camera focus for a step: frame the active station and the token's
 * destination. The controller widens the offset on portrait viewports.
 */
export function focusForStation(stationId: StationId): { position: Vec3; lookAt: Vec3 } {
  const target = STATION_POS[stationId];
  // Pull the camera back along the radial direction from the room centre,
  // with extra height so the token and station both stay in frame.
  const dirX = target.x === 0 ? 0 : Math.sign(target.x);
  const dirZ = target.z > 2.5 ? 1 : 0.6;
  return {
    position: v3(target.x + dirX * 7.5, target.y + 6.0, target.z + 5.8 + dirZ * 3.2),
    lookAt: v3(target.x, target.y + 0.4, target.z),
  };
}

/** Fallback focus used for the cabinet, which sits near the room centre. */
export function cabinetFocus(): { position: Vec3; lookAt: Vec3 } {
  return {
    position: v3(0, 8.2, 13.5),
    lookAt: v3(0, 1.6, 3.2),
  };
}
