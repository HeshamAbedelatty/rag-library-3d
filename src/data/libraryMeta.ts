import type { StationId } from './journey';

export interface StationCardMeta {
  title: string;
  description: string;
  /** Journey step this station belongs to. */
  stepId: string;
}

export interface FailureChipMeta {
  id: string;
  label: string;
  detail: string;
  /** Journey step the chip jumps to (includes its chapter). */
  stepId: string;
  /** Toggle option indexes (by group) that reproduce this failure in the lesson. */
  toggleOverrides: number[];
}

export interface StageQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  correctFeedback: string;
  incorrectFeedback: string;
}

export const STATION_CARDS: Record<StationId, StationCardMeta> = {
  intake: {
    title: 'Document Intake',
    description: 'A raw file lands on the tray and is tagged with source metadata.',
    stepId: 'doc-intake',
  },
  chunking: {
    title: 'Chunking Table',
    description: 'The cutter splits the document into small overlapping chunk cards.',
    stepId: 'doc-chunks',
  },
  embedding: {
    title: 'Embedding Station',
    description: 'Each chunk becomes a vector — meaning as coordinates.',
    stepId: 'doc-embed',
  },
  cabinet: {
    title: 'Vector Database Cabinet',
    description: 'Vectors stored beside chunk text and metadata; shared by both journeys.',
    stepId: 'doc-store',
  },
  question: {
    title: 'Question Desk',
    description: 'The user’s question arrives as a speech bubble, ready to embed.',
    stepId: 'q-arrive',
  },
  search: {
    title: 'Search Gateway',
    description: 'The query vector searches the same cabinet the document was stored in.',
    stepId: 'q-search',
  },
  ranking: {
    title: 'Ranking Tray',
    description: 'Matched cards are reranked and only the top-k continue.',
    stepId: 'q-rank',
  },
  writer: {
    title: "Writer's Desk",
    description: 'A prompt of rules + question + chunks becomes a cited answer or abstention.',
    stepId: 'q-answer',
  },
};

export const FAILURE_CHIPS: FailureChipMeta[] = [
  {
    id: 'bad-cut',
    label: 'Chunking Errors',
    detail:
      'Tiny or badly cut chunks can split a fact across pieces. Try “Tiny” and watch the running example become incomplete.',
    stepId: 'doc-chunks',
    toggleOverrides: [0],
  },
  {
    id: 'wrong-map',
    label: 'Embedding Space Mismatch',
    detail:
      'If the question and chunks use different embedding models, their coordinates cannot be compared. The retrieved matches become meaningless.',
    stepId: 'q-search',
    toggleOverrides: [2],
  },
  {
    id: 'cluttered-cards',
    label: 'Low Recall / Noise',
    detail:
      'Too many chunks add noise and can push the right answer out of the prompt. This demo switches the example to k=4.',
    stepId: 'q-rank',
    toggleOverrides: [1],
  },
  {
    id: 'outdated-page',
    label: 'Stale Index / Hallucination',
    detail:
      'An outdated index can produce a confident, cited answer that is no longer true. This demo switches the example to a stale snapshot.',
    stepId: 'q-answer',
    toggleOverrides: [2],
  },
];

export const STEP_QUIZZES: Record<string, StageQuiz> = {
  'q-arrive': {
    question: 'What is the main job of RAG?',
    options: [
      'Retrain the model on every new document',
      'Retrieve relevant chunks at query time, then generate',
      'Store all documents inside the model weights',
    ],
    correctIndex: 1,
    correctFeedback:
      'Correct — RAG fetches relevant context at query time instead of relying on memorized weights.',
    incorrectFeedback:
      'Not quite. RAG fetches relevant chunks at query time; it does not retrain the model or store documents in its weights.',
  },
  'doc-chunks': {
    question: 'Why do we add overlap between neighboring chunks?',
    options: [
      'To keep sentences and context intact across chunk boundaries',
      'To double the indexing cost',
      'To hide source metadata from retrieval',
    ],
    correctIndex: 0,
    correctFeedback: 'Correct — overlap preserves context that would otherwise be sliced in two.',
    incorrectFeedback: 'Not quite. Overlap exists so facts spanning a boundary are not lost.',
  },
  'doc-embed': {
    question: 'How do dense embeddings match “rate limit” with “throttling”?',
    options: [
      'By counting shared keywords only',
      'By placing similar meanings close together in vector space',
      'By sorting chunks alphabetically',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — cosine similarity clusters semantically similar text.',
    incorrectFeedback: 'Not quite. Embeddings capture meaning, not just shared words.',
  },
  'doc-store': {
    question: 'What must a vector store entry keep besides the embedding?',
    options: [
      'Only the file size in bytes',
      'The full chunk text and metadata payload',
      'A random access password',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — retrieval needs the payload for context, filtering, and citation.',
    incorrectFeedback: 'Not quite. The payload must carry the original text and metadata.',
  },
  'q-search': {
    question: 'Which search style works best for queries containing exact identifiers like /v2/search?',
    options: [
      'Dense vector search + BM25 keyword search (hybrid)',
      'Randomly picking 1 chunk',
      'Disabling all metadata filters',
    ],
    correctIndex: 0,
    correctFeedback: 'Correct — hybrid search combines semantic match with exact keyword match.',
    incorrectFeedback: 'Not quite. Hybrid (dense + sparse) retrieval puts exact identifiers first.',
  },
  'q-answer': {
    question: 'If retrieval returns no relevant chunks, what should the generator do?',
    options: [
      'Invent a plausible answer anyway',
      'Abstain and report that the docs do not cover it',
      'Cite a random unrelated chunk',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — grounded abstention prevents confident hallucinations.',
    incorrectFeedback: 'Not quite. A grounded system should admit when the corpus lacks the answer.',
  },
};
