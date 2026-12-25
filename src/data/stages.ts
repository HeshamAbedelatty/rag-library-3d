export type WingId = 'overview' | 'prep' | 'reading';

export interface StageToggleOption {
  id: string;
  label: string;
  effect: string;
}

export interface StageToggleGroup {
  label: string;
  options: StageToggleOption[];
  defaultIndex: number;
}

export interface RagStage {
  id: string;
  wing: WingId;
  wingLabel: string;
  title: string;
  question: string;
  summary: string;
  flow: {
    input: string;
    action: string;
    output: string;
  };
  toggleGroups: StageToggleGroup[];
  terms: string[];
  tradeoffs: {
    pros: string[];
    cons: string[];
  };
  watchout: string;
}

export const RAG_STAGES: RagStage[] = [
  {
    id: 'big-picture',
    wing: 'overview',
    wingLabel: 'Whole Library — Big Picture',
    title: 'Closed-Book vs. Open-Book AI',
    question: 'Why not rely on the LLM’s parametric memory?',
    summary:
      'An LLM’s weights are frozen at training time — they cannot know your private docs. RAG adds non-parametric retrieval: fetch relevant chunks at query time, then generate.',
    flow: {
      input: 'User query',
      action: 'Retrieve top-k chunks',
      output: 'Grounded answer + citations',
    },
    toggleGroups: [
      {
        label: 'Compare',
        defaultIndex: 1,
        options: [
          {
            id: 'memory',
            label: 'Memory Only',
            effect: 'Closed-book generation from parametric memory — guesses private facts.',
          },
          {
            id: 'library',
            label: 'RAG Lookup',
            effect: 'Retrieves real chunks first, then generates with citations.',
          },
        ],
      },
    ],
    terms: ['Parametric memory', 'Non-parametric retrieval', 'Grounding'],
    tradeoffs: {
      pros: ['No retraining when the corpus changes', 'Answers cite verifiable sources'],
      cons: ['Adds retrieval latency per query', 'Quality depends on index freshness'],
    },
    watchout: 'Closed-book answers can sound confident while hallucinating private details.',
  },
  {
    id: 'card-cutting',
    wing: 'prep',
    wingLabel: 'Prep Room — Set Up Once',
    title: 'Chunking & Overlap',
    question: 'How do you split documents into retrievable units?',
    summary:
      'Documents are split into chunks (~256–512 tokens) with ~10% overlap so sentences and tables are not cut in half. Each chunk gets metadata: source, section, page.',
    flow: {
      input: 'Raw documents (PDF, docs, code)',
      action: 'Split into overlapping chunks',
      output: 'Chunks + metadata',
    },
    toggleGroups: [
      {
        label: 'Chunk size',
        defaultIndex: 1,
        options: [
          {
            id: 'tiny',
            label: 'Tiny (~64 tok)',
            effect: 'Fragments lose context — “it” no longer refers to anything.',
          },
          {
            id: 'just-right',
            label: 'Just Right (~512 + overlap)',
            effect: 'Self-contained chunks; overlap preserves boundary context.',
          },
          {
            id: 'huge',
            label: 'Huge (4k+ tok)',
            effect: 'Mixed topics dilute embeddings and waste context window.',
          },
        ],
      },
    ],
    terms: ['Chunking', 'Chunk overlap', 'Metadata enrichment'],
    tradeoffs: {
      pros: ['Focused chunks embed cleanly', 'Metadata enables pre-filtering'],
      cons: ['Bad boundaries split facts across chunks', 'Overlap duplicates tokens (~10% storage cost)'],
    },
    watchout: 'Too-small chunks lose context; too-large chunks bury the signal in noise.',
  },
  {
    id: 'topic-map',
    wing: 'prep',
    wingLabel: 'Prep Room — Set Up Once',
    title: 'Embeddings & Vector Space',
    summary:
      'An embedding model maps each chunk’s text to a high-dimensional vector. Similar meanings land near each other — “rate limit” sits beside “throttling” even with zero shared words.',
    question: 'How do you match a query to chunks semantically?',
    flow: {
      input: 'Chunk text',
      action: 'Embed → vector coordinates',
      output: 'Dense vectors',
    },
    toggleGroups: [
      {
        label: 'Matching view',
        defaultIndex: 1,
        options: [
          {
            id: 'words',
            label: 'Lexical Only (BM25)',
            effect: 'Misses “throttling” when the doc says “rate limit”.',
          },
          {
            id: 'synonym',
            label: 'Dense Embeddings',
            effect: 'Cosine similarity clusters synonyms in vector space.',
          },
        ],
      },
    ],
    terms: ['Embedding model', 'Cosine similarity', 'Vector space'],
    tradeoffs: {
      pros: ['Handles paraphrases and synonyms', 'Language-agnostic semantic match'],
      cons: ['Query and chunks must use the same embedding model', 'Weak on exact identifiers like /v2/search'],
    },
    watchout: 'Embedding a query with a different model than the chunks produces meaningless coordinates.',
  },
  {
    id: 'card-catalog',
    wing: 'prep',
    wingLabel: 'Prep Room — Set Up Once',
    title: 'Vector Store & ANN Index',
    question: 'Where do vectors live so search stays fast?',
    summary:
      'A vector database stores each embedding in an ANN graph (e.g. HNSW) for millisecond nearest-neighbor search, alongside the full chunk payload: raw text + metadata for filtering and citation.',
    flow: {
      input: 'Vectors + payloads',
      action: 'Index into ANN graph',
      output: 'Queryable vector store',
    },
    toggleGroups: [
      {
        label: 'Highlight',
        defaultIndex: 0,
        options: [
          {
            id: 'contents',
            label: 'Payload Contents',
            effect: 'Each entry keeps the vector, full chunk text, and metadata.',
          },
          {
            id: 'shortcuts',
            label: 'HNSW Layers',
            effect: 'Graph layers jump straight to the right neighborhood — no full scan.',
          },
        ],
      },
    ],
    terms: ['Vector database', 'HNSW (approximate NN)', 'Payload + metadata'],
    tradeoffs: {
      pros: ['Sub-10ms retrieval over millions of vectors', 'Payload avoids a second lookup for text'],
      cons: ['Graph index uses extra RAM', 'Stale payloads must be re-indexed on doc updates'],
    },
    watchout: 'A vector alone cannot answer — the payload must carry the original chunk text.',
  },
  {
    id: 'librarian',
    wing: 'reading',
    wingLabel: 'Reading Room — Every Time You Ask',
    title: 'Query Pipeline: Retrieve & Rank',
    question: 'What runs between the query and the generator?',
    summary:
      'The query is embedded, hybrid search (dense vectors + BM25 keywords) runs with metadata filters, then top-k chunks are reranked before the best ones enter the prompt.',
    flow: {
      input: 'Query + filters',
      action: 'Embed → hybrid search → rerank',
      output: 'Top-k context chunks',
    },
    toggleGroups: [
      {
        label: 'Top-K',
        defaultIndex: 0,
        options: [
          {
            id: 'top3',
            label: 'k=3 (Focused)',
            effect: 'Tight context — highest precision, may miss supporting detail.',
          },
          {
            id: 'top6',
            label: 'k=6 (Noisy)',
            effect: 'More recall but low-relevance chunks dilute the prompt.',
          },
        ],
      },
      {
        label: 'Search style',
        defaultIndex: 1,
        options: [
          {
            id: 'meaning',
            label: 'Dense Only',
            effect: 'Great for paraphrases, but can miss exact paths like /v2/search.',
          },
          {
            id: 'hybrid',
            label: 'Hybrid (dense + BM25)',
            effect: 'Combines semantic + keyword match — exact IDs rank first.',
          },
        ],
      },
    ],
    terms: ['Query embedding', 'Hybrid search (dense + sparse)', 'Top-K & reranking', 'Metadata filtering'],
    tradeoffs: {
      pros: ['Hybrid search covers synonyms and exact identifiers', 'Filters enforce tenant/permission boundaries'],
      cons: ['Low k misses context; high k adds noise and latency', 'Reranking adds a small compute cost'],
    },
    watchout: 'Dense-only retrieval can rank /v2/auth above /v2/search for endpoint questions — hybrid fixes it.',
  },
  {
    id: 'writer-desk',
    wing: 'reading',
    wingLabel: 'Reading Room — Every Time You Ask',
    title: 'Generation & Citation',
    question: 'How is the answer produced — and when should it refuse?',
    summary:
      'The generator receives a prompt: system rules + user query + top-k chunks. It must ground every claim in the context and cite sources — or abstain when the corpus lacks the answer.',
    flow: {
      input: 'Prompt (rules + query + chunks)',
      action: 'Grounded generation',
      output: 'Answer with citations / abstention',
    },
    toggleGroups: [
      {
        label: 'Try',
        defaultIndex: 0,
        options: [
          {
            id: 'good',
            label: 'Fresh Index',
            effect: 'Accurate answer with correct [1] source citations.',
          },
          {
            id: 'missing',
            label: 'Missing Doc',
            effect: 'No relevant chunks — model abstains: “not in the provided docs”.',
          },
          {
            id: 'outdated',
            label: 'Stale Index',
            effect: 'Cites an outdated snapshot — citations cannot fix stale data.',
          },
        ],
      },
    ],
    terms: ['Prompt construction', 'Context window', 'Grounded generation', 'Abstention'],
    tradeoffs: {
      pros: ['Citations make every claim auditable', 'Explicit abstention prevents confident hallucinations'],
      cons: ['Cannot fix stale or contradictory source docs', 'Long contexts can exceed the model’s window'],
    },
    watchout: 'Citations make verification easy, not infallible — re-index when docs change.',
  },
];
