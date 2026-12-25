export interface PropCardMeta {
  title: string;
  description: string;
  stageIndex: number;
}

export interface FailureChipMeta {
  id: string;
  label: string;
  detail: string;
  stageIndex: number;
  partId: string;
}

export interface StageQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  correctFeedback: string;
  incorrectFeedback: string;
}

export const PROP_CARDS: Record<string, PropCardMeta> = {
  'smart-library': {
    title: 'RAG Pipeline Overview',
    description: 'Contrasts closed-book parametric memory with retrieve-then-generate RAG.',
    stageIndex: 0,
  },
  'card-cutting': {
    title: 'Chunking Desk',
    description: 'Splits documents into ~512-token chunks with overlap and metadata headers.',
    stageIndex: 1,
  },
  'topic-map': {
    title: 'Embedding Space',
    description: 'Embeds chunks into vectors so semantically similar text clusters together.',
    stageIndex: 2,
  },
  'card-catalog': {
    title: 'Vector Store',
    description: 'HNSW index storing vectors alongside chunk text and metadata payloads.',
    stageIndex: 3,
  },
  librarian: {
    title: 'Retriever',
    description: 'Embeds the query, runs hybrid search with filters, and reranks top-k chunks.',
    stageIndex: 4,
  },
  'writer-desk': {
    title: 'Generator',
    description: 'Builds the prompt (rules + query + chunks) and produces cited or abstained answers.',
    stageIndex: 5,
  },
};

export const FAILURE_CHIPS: FailureChipMeta[] = [
  {
    id: 'bad-cut',
    label: 'Chunking Errors',
    detail: 'Chunks without overlap can split a fact or table row, leaving retrieval incomplete.',
    stageIndex: 1,
    partId: 'card-cutting',
  },
  {
    id: 'wrong-map',
    label: 'Embedding Space Mismatch',
    detail: 'Querying with a different embedding model than the index produces garbage coordinates.',
    stageIndex: 2,
    partId: 'topic-map',
  },
  {
    id: 'cluttered-cards',
    label: 'Low Recall / Noise',
    detail: 'k too small misses supporting chunks; k too large floods the prompt with irrelevant text.',
    stageIndex: 4,
    partId: 'librarian',
  },
  {
    id: 'outdated-page',
    label: 'Stale Index / Hallucination',
    detail: 'If the index is outdated or the doc is missing, even cited answers can be wrong.',
    stageIndex: 5,
    partId: 'writer-desk',
  },
];

export const STAGE_QUIZZES: StageQuiz[] = [
  {
    question: 'What is the main job of RAG?',
    options: [
      'Retrain the model on every new document',
      'Retrieve relevant chunks at query time, then generate',
      'Store all documents inside the model weights',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — RAG retrieves non-parametric context per query instead of memorizing.',
    incorrectFeedback: 'Not quite. RAG fetches relevant chunks at query time; it does not retrain or memorize.',
  },
  {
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
  {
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
  {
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
  {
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
  {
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
];
