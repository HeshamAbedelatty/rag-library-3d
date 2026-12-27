import type { Scenario } from '../data/scenarios';

/** Chunk-size modes that change how many vectors the space contains. */
export type EmbedMode = 'just-right' | 'tiny' | 'huge';

/** One point in the 3D meaning space: what it is, where it sits, how it looks. */
export interface EmbedItem {
  /** Stable key: chunk id, `${chunkId}-f${n}` fragment, or `slab-${n}`. */
  key: string;
  /** Short label on the flying proxy card and the pick chip. */
  label: string;
  /** One-line chunk text shown when the point is inspected. */
  blurb: string;
  /** Source document label carried on the stored record. */
  source: string;
  /** Plain-English meaning cluster the point belongs to. */
  cluster: string;
  /** Whether the chunk can answer the running question. */
  relevant: boolean;
  /** Illustrative coordinates inside the vector-space frame. */
  x: number;
  y: number;
  z: number;
  /** Illustrative point colour (cluster palette, washed out for bad modes). */
  color: number;
  /** Sphere radius — fragments are small, mixed slabs are big. */
  radius: number;
  /** A few illustrative vector values, shown on selection. Not real output. */
  numbers: number[];
  /** Whether same-cluster neighbours get a link line (only just-right). */
  link: boolean;
}

/** What the UI needs to show when a vector point is tapped or picked. */
export interface VectorPickInfo {
  index: number;
  label: string;
  blurb: string;
  cluster: string;
  numbers: number[];
}

export const EMBED_PALETTE = [0x0f766e, 0x6d28d9, 0xd97706, 0x1d4ed8, 0x78716c];
const CLARITY_GRAY = 0x8a7f70;
const FRAGMENT_CLUSTER = 'fragments · unclear meaning';
const MIXED_CLUSTER = 'mixed topics · illustrative';

function hashKey(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100000 / 100000;
}

function jitter(key: string, salt: number, amount: number): number {
  return (hashKey(`${key}:${salt}`) - 0.5) * 2 * amount;
}

function vecNumbers(key: string): number[] {
  return [0, 1, 2, 3].map((salt) =>
    Math.round(jitter(key, 100 + salt, 1) * 100) / 100
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function mixHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

function avgHex(colors: number[]): number {
  if (colors.length === 0) return CLARITY_GRAY;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const color of colors) {
    r += (color >> 16) & 255;
    g += (color >> 8) & 255;
    b += color & 255;
  }
  const n = colors.length;
  return (
    ((Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n)) >>> 0
  );
}

/**
 * Derive the vector-space contents for a scenario and chunking mode.
 * Pure and deterministic — safe for tests and for the UI's pick chips.
 * All coordinates are illustrative stand-ins, not real model output.
 */
export function buildEmbedItems(scenario: Scenario, mode: EmbedMode): EmbedItem[] {
  const items: EmbedItem[] = [];
  const clusterIndex = new Map<string, number>();
  const colorFor = (cluster: string): number => {
    if (!clusterIndex.has(cluster)) clusterIndex.set(cluster, clusterIndex.size);
    return EMBED_PALETTE[(clusterIndex.get(cluster) ?? 0) % EMBED_PALETTE.length];
  };

  if (mode === 'tiny') {
    // Context-starved slivers: twice as many small, washed-out points whose
    // meaning is genuinely unclear — scattered near their parent chunk.
    for (const chunk of scenario.chunks) {
      const base = colorFor(chunk.meaning.cluster);
      for (let fragment = 0; fragment < 2; fragment++) {
        const key = `${chunk.id}-f${fragment}`;
        items.push({
          key,
          label: `${chunk.label}·${fragment + 1}`,
          blurb: `${chunk.blurb} — a tiny fragment; the surrounding context may be lost.`,
          source: chunk.source,
          cluster: FRAGMENT_CLUSTER,
          relevant: chunk.relevant,
          x: clamp(chunk.meaning.x + jitter(key, 1, 0.45), -2.1, 2.1),
          y: clamp(chunk.meaning.y + jitter(key, 2, 0.35), 0.55, 3.1),
          z: clamp(chunk.meaning.z + jitter(key, 3, 0.4), -1.1, 1.3),
          color: mixHex(base, CLARITY_GRAY, 0.55),
          radius: 0.1,
          numbers: vecNumbers(key),
          link: false,
        });
      }
    }
    return items;
  }

  if (mode === 'huge') {
    // Mega-chunks: few large points, each a blend of several topics.
    const slabs = Math.ceil(scenario.chunks.length / 2);
    for (let slab = 0; slab < slabs; slab++) {
      const members = scenario.chunks.slice(slab * 2, slab * 2 + 2);
      if (members.length === 0) continue;
      const key = `slab-${slab}`;
      const mean = (pick: (chunk: (typeof members)[number]) => number): number =>
        members.reduce((sum, chunk) => sum + pick(chunk), 0) / members.length;
      const memberColors = members.map((chunk) => colorFor(chunk.meaning.cluster));
      items.push({
        key,
        label: members.map((chunk) => chunk.label).join(' + '),
        blurb: `${members.map((chunk) => chunk.blurb).join(' / ')} — one slab mixing several topics.`,
        source: members[0]?.source ?? '',
        cluster: MIXED_CLUSTER,
        relevant: members.some((chunk) => chunk.relevant),
        x: clamp(mean((chunk) => chunk.meaning.x), -2.1, 2.1),
        y: clamp(mean((chunk) => chunk.meaning.y), 0.6, 3.1),
        z: clamp(mean((chunk) => chunk.meaning.z), -1.1, 1.3),
        color: mixHex(avgHex(memberColors), CLARITY_GRAY, 0.25),
        radius: 0.24,
        numbers: vecNumbers(key),
        link: false,
      });
    }
    return items;
  }

  // Just right: one clustered point per chunk.
  for (const chunk of scenario.chunks) {
    items.push({
      key: chunk.id,
      label: chunk.label,
      blurb: chunk.blurb,
      source: chunk.source,
      cluster: chunk.meaning.cluster,
      relevant: chunk.relevant,
      x: chunk.meaning.x,
      y: chunk.meaning.y,
      z: chunk.meaning.z,
      color: colorFor(chunk.meaning.cluster),
      radius: 0.16,
      numbers: vecNumbers(chunk.id),
      link: true,
    });
  }
  return items;
}
