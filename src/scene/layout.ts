import type { ChapterId, StationId } from '../data/journey';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/**
 * Two pipeline lanes sharing one vector database:
 *
 *   INDEXING (z = -5):  DOCUMENT IN → CHUNKER → EMBEDDER
 *   VECTOR DB (centre): vectors + payload records, written and read by both
 *   QUERY    (z = +3.5): QUESTION IN → RETRIEVER → RERANKER → GENERATOR
 */
export const STATION_POS: Record<StationId, Vec3> = {
  intake: v3(-9, 1.2, -5),
  chunking: v3(-4.5, 1.2, -5),
  embedding: v3(0, 1.2, -5),
  // Centred between the lanes (indexing z=-5, query z=+3.5) and offset in
  // x so its wide body never sits directly in front of a lane console.
  cabinet: v3(2.4, 1.4, -0.2),
  question: v3(-9, 1.2, 3.5),
  search: v3(-4.5, 1.2, 3.5),
  ranking: v3(4.5, 1.2, 3.5),
  writer: v3(9, 1.2, 3.5),
};

/** Where tokens hover while travelling (just above console height). */
export const TOKEN_Y = 1.35;

/**
 * Dedicated vector-space platform behind the indexing lane. Nothing else
 * is placed inside x ∈ [-4.3, 4.3], z ∈ [-10.1, -7.5], y > 0 — the nearest
 * station (EMBEDDER at z = -5) is ~2.5 units in front of the frame.
 */
export const VECTOR_SPACE = {
  center: v3(0, 3.7, -8.8),
  /** Interior half-extents that vector points are clamped into. */
  half: v3(3.5, 1.9, 0.85),
};

/** Points tokens travel through, keyed by journey step id. */
export const STEP_WAYPOINTS: Record<string, Vec3[]> = {
  'doc-intake': [v3(-12, TOKEN_Y, -5), STATION_POS.intake],
  'doc-chunks': [STATION_POS.intake, v3(-6.75, TOKEN_Y, -5), STATION_POS.chunking],
  'doc-embed': [STATION_POS.chunking, v3(-2.25, TOKEN_Y, -5), STATION_POS.embedding],
  'doc-store': [
    STATION_POS.embedding,
    v3(1.2, TOKEN_Y, -2.2),
    v3(2.4, TOKEN_Y, 1.3),
  ],
  'q-arrive': [v3(-12, TOKEN_Y, 3.5), STATION_POS.question],
  'q-search': [
    STATION_POS.question,
    v3(-6.75, TOKEN_Y, 3.5),
    STATION_POS.search,
    v3(1.2, TOKEN_Y, 2.4),
    v3(2.4, TOKEN_Y, 1.3),
  ],
  // At ranking time the retrieved cards are already in the tray; this short
  // hop reads as the sorting pass that assigns their rank order.
  'q-rank': [v3(-4.5, TOKEN_Y, 3.0), v3(4.5, TOKEN_Y + 0.3, 3.5), STATION_POS.ranking],
  // The question token travels from the database (where it searched) along
  // the query lane to the generator; ranked cards follow into the prompt.
  'q-answer': [v3(2.4, TOKEN_Y, 1.3), v3(4.5, TOKEN_Y, 3.5), STATION_POS.writer],
};

/** Waypoints for the cards pulled out of the database during retrieval. */
export const RETRIEVAL_LEG: Vec3[] = [
  v3(2.3, 1.5, 1.45),
  v3(2.2, 1.35, 2.7),
  v3(3.6, 1.3, 3.3),
  STATION_POS.ranking,
];

export const OVERVIEW_CAMERA = {
  // Steep, fairly close angle: the lanes separate vertically on screen so
  // the mid-room VECTOR DB reads as sitting *between* them, and the blocks
  // fill more of the frame.
  position: v3(0, 14.5, 15.5),
  lookAt: v3(0, 0.9, -1.0),
};

const CHAPTER_TINT: Record<ChapterId, number> = {
  document: 0x0f766e, // teal — indexing lane
  question: 0xd97706, // amber — query lane
};

export function chapterTint(chapterId: ChapterId): number {
  return CHAPTER_TINT[chapterId];
}

/**
 * Uniform front-facing camera for the Indexing lane: every stop uses the
 * same angle and distance — only the framed station changes.
 */
export function indexingFocus(stationId: StationId): { position: Vec3; lookAt: Vec3 } {
  const target = STATION_POS[stationId];
  return {
    position: v3(target.x, target.y + 5.2, target.z + 8.6),
    lookAt: v3(target.x, target.y + 0.5, target.z),
  };
}

/**
 * Uniform front-facing camera for the Query lane: same angle and distance
 * as the Indexing lane, aimed at the active station so the VECTOR DB never
 * blocks it and station names don't overlap.
 */
export function queryFocus(stationId: StationId): { position: Vec3; lookAt: Vec3 } {
  const target = STATION_POS[stationId];
  return {
    position: v3(target.x, target.y + 5.2, target.z + 8.6),
    lookAt: v3(target.x, target.y + 0.5, target.z),
  };
}

/**
 * Focus for the embedding stop: frame both the EMBEDDER console and the
 * vector-space platform behind it.
 */
export function vectorSpaceFocus(): { position: Vec3; lookAt: Vec3 } {
  return {
    position: v3(0, 8, 4),
    lookAt: v3(0, 2.8, -7),
  };
}
