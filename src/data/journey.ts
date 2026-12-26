export type ChapterId = 'document' | 'question';
export type ActorKind = 'document' | 'question' | 'chunks' | 'answer' | 'none';
export type StationId =
  | 'intake'
  | 'chunking'
  | 'embedding'
  | 'cabinet'
  | 'question'
  | 'search'
  | 'ranking'
  | 'writer';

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

export interface JourneyStep {
  id: string;
  chapterId: ChapterId;
  /** Zero-based position inside its chapter (always 0–3). */
  index: number;
  stationId: StationId;
  /** The single visible moving actor for this stop. */
  actor: ActorKind;
  title: string;
  question: string;
  summary: string;
  /** One-sentence explanation pinned to the 3D callout. */
  callout: string;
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

export interface JourneyChapter {
  id: ChapterId;
  title: string;
  subtitle: string;
  steps: JourneyStep[];
}

const documentChapter: JourneyChapter = {
  id: 'document',
  title: "Part 1 · The document's journey",
  subtitle: 'Watch one document get cut up, embedded, and shelved in the library.',
  steps: [
    {
      id: 'doc-intake',
      chapterId: 'document',
      index: 0,
      stationId: 'intake',
      actor: 'document',
      title: 'A document arrives',
      question: 'Where do the library’s pages come from?',
      summary:
        'Everything starts with one raw file — a PDF, a doc, or a code file — dropped on the intake tray. The library stamps it with a label and source details so every later piece can be traced back to its origin.',
      callout: 'A labelled document card lands on the intake tray, ready to be processed.',
      flow: {
        input: 'Raw file (PDF, docs, code)',
        action: 'Tag it with source and section metadata',
        output: 'One document record',
      },
      toggleGroups: [],
      terms: ['Ingestion', 'Source metadata'],
      tradeoffs: {
        pros: ['Source details travel with every later chunk', 'Answers can be traced back to a file'],
        cons: ['Messy files need cleaning before they index well', 'Wrong metadata produces wrong citations'],
      },
      watchout:
        'If the source label is wrong at intake, every chunk inherits the wrong citation.',
    },
    {
      id: 'doc-chunks',
      chapterId: 'document',
      index: 1,
      stationId: 'chunking',
      actor: 'document',
      title: 'Split into chunks',
      question: 'How do we turn long documents into searchable pieces?',
      summary:
        'The cutter splits each document into small chunks — often about 256–512 tokens — with a little overlap. Every card keeps its source, section, and page details so it can be traced back later.',
      callout: 'The page is cut into small overlapping cards that each keep their source details.',
      flow: {
        input: 'Raw documents (PDF, docs, code)',
        action: 'Split into overlapping chunks',
        output: 'Chunks with source details',
      },
      toggleGroups: [
        {
          label: 'Chunk size',
          defaultIndex: 1,
          options: [
            {
              id: 'tiny',
              label: 'Tiny (~64 tok)',
              effect:
                'Fragments lose context — “it” no longer refers to anything and a split fact becomes incomplete.',
            },
            {
              id: 'just-right',
              label: 'Just Right (~512 + overlap)',
              effect: 'Self-contained chunks; overlap preserves context across boundaries.',
            },
            {
              id: 'huge',
              label: 'Huge (4k+ tok)',
              effect: 'Mixed topics dilute the embedding and waste space in the prompt.',
            },
          ],
        },
      ],
      terms: ['Chunking', 'Chunk overlap', 'Metadata enrichment'],
      tradeoffs: {
        pros: ['Focused chunks embed cleanly', 'Source metadata enables filtering and citations'],
        cons: ['Bad boundaries can split a fact', 'Overlap repeats some text and uses extra storage'],
      },
      watchout: 'Too-small chunks lose context; too-large chunks bury the signal in noise.',
    },
    {
      id: 'doc-embed',
      chapterId: 'document',
      index: 2,
      stationId: 'embedding',
      actor: 'chunks',
      title: 'Create embeddings',
      question: 'How can search match meanings, not just exact words?',
      summary:
        'The embedding station turns each chunk card into a list of numbers — a vector — that represents its meaning. Cards with similar meanings land near each other in vector space, even when they share no keywords.',
      callout: 'Each chunk card passes through the embedding station and gains a vector badge.',
      flow: {
        input: 'Chunk text',
        action: 'Embed text into meaning coordinates',
        output: 'Vectors',
      },
      toggleGroups: [],
      terms: ['Embedding model', 'Cosine similarity', 'Vector space'],
      tradeoffs: {
        pros: ['Handles paraphrases and synonyms', 'Can match similar meanings across languages'],
        cons: [
          'Query and chunks must use the same embedding model',
          'Weak on exact identifiers such as /v2/search',
        ],
      },
      watchout: 'Embedding a query with a different model than the chunks produces meaningless comparisons.',
    },
    {
      id: 'doc-store',
      chapterId: 'document',
      index: 3,
      stationId: 'cabinet',
      actor: 'chunks',
      title: 'Store it in the database',
      question: 'Where do the vectors and original text live?',
      summary:
        'The vector database cabinet stores each vector next to its original chunk text and metadata — one labelled drawer per record. An index such as HNSW makes nearest-neighbour search fast without checking every entry. This cabinet is the same one the question journey will search later.',
      callout: 'Each card settles into the cabinet: vector, original text, and metadata together.',
      flow: {
        input: 'Vectors + source details',
        action: 'Index into a fast nearest-neighbour structure',
        output: 'Searchable vector store',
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
              effect: 'Graph layers jump toward the right neighbourhood — no full scan.',
            },
          ],
        },
      ],
      terms: ['Vector database', 'HNSW (approximate NN)', 'Payload + metadata'],
      tradeoffs: {
        pros: ['Fast nearest-neighbour search over large collections', 'The payload avoids a second lookup for text'],
        cons: ['Graph indexes use extra memory', 'Changed documents must be re-indexed'],
      },
      watchout: 'A vector alone cannot answer — the payload must carry the original chunk text and source details.',
    },
  ],
};

const questionChapter: JourneyChapter = {
  id: 'question',
  title: "Part 2 · The question's journey",
  subtitle: 'Now ask something — the same library cabinet answers.',
  steps: [
    {
      id: 'q-arrive',
      chapterId: 'question',
      index: 0,
      stationId: 'question',
      actor: 'question',
      title: 'A question arrives',
      question: 'How does asking the library work?',
      summary:
        'A question is just another piece of text. It lands on the question desk as a speech bubble — and, crucially, it will be embedded with the same model that embedded the stored chunks, so their vectors can be compared.',
      callout: 'The question bubble arrives at the desk, ready to become a query vector.',
      flow: {
        input: 'User question',
        action: 'Wrap it as a speech bubble on the desk',
        output: 'A pending query',
      },
      toggleGroups: [],
      terms: ['Natural-language query', 'Grounding'],
      tradeoffs: {
        pros: ['Questions stay in plain language', 'Every ask follows the same pipeline'],
        cons: ['Ambiguous questions retrieve ambiguous chunks', 'Typos can shift the query vector'],
      },
      watchout: 'A vague question produces a vague query vector — retrieval can only be as precise as the question.',
    },
    {
      id: 'q-search',
      chapterId: 'question',
      index: 1,
      stationId: 'search',
      actor: 'question',
      title: 'Search the library',
      question: 'How does the question find the right chunks?',
      summary:
        'The question bubble travels to the search gateway and becomes a query vector — using the same embedding model as the stored chunks. The query enters the very same cabinet from Part 1, and matching chunk cards slide out. Hybrid search blends meaning and keyword match; filters keep it inside the right collection.',
      callout: 'The query vector enters the shared cabinet and matching chunk cards slide out.',
      flow: {
        input: 'Question + filters',
        action: 'Embed → hybrid search → rerank',
        output: 'Candidate chunks',
      },
      toggleGroups: [
        {
          label: 'Search style',
          defaultIndex: 0,
          options: [
            {
              id: 'hybrid',
              label: 'Hybrid (dense + BM25)',
              effect: 'Combines meaning and keyword match so exact identifiers are easier to rank first.',
            },
            {
              id: 'dense',
              label: 'Dense Only',
              effect: 'Strong on paraphrases, but exact identifiers can rank too low.',
            },
            {
              id: 'mismatch',
              label: 'Different Embedding Model',
              effect:
                'Query and chunks use different embedding models — their coordinates cannot be compared.',
            },
          ],
        },
      ],
      terms: ['Hybrid search (dense + sparse)', 'Metadata filtering', 'Query embedding'],
      tradeoffs: {
        pros: ['Hybrid search covers synonyms and exact identifiers', 'Filters enforce tenant and permission boundaries'],
        cons: ['Dense-only search can bury exact identifiers', 'A mismatched model makes every match meaningless'],
      },
      watchout: 'If the query and chunks were embedded by different models, no comparison is meaningful.',
    },
    {
      id: 'q-rank',
      chapterId: 'question',
      index: 2,
      stationId: 'ranking',
      actor: 'chunks',
      title: 'Rank the matches',
      question: 'Which chunks deserve a spot in the prompt?',
      summary:
        'Retrieval returns candidates, not answers. The matched cards land in the sorting tray, get reranked, and only the top-k continue toward the writer — enough context without drowning the prompt in noise.',
      callout: 'Matched cards land in the sorting tray; only the top-k earn a rank badge.',
      flow: {
        input: 'Candidate chunks',
        action: 'Rerank and keep the top-k',
        output: 'Focused context set',
      },
      toggleGroups: [
        {
          label: 'Top-K',
          defaultIndex: 0,
          options: [
            {
              id: 'top3',
              label: 'k=3 (Focused)',
              effect: 'Tight context — highest precision, but it may miss supporting detail.',
            },
            {
              id: 'top6',
              label: 'k=6 (Noisy)',
              effect: 'More recall, but low-relevance chunks add noise and latency.',
            },
          ],
        },
      ],
      terms: ['Top-K & reranking', 'Precision & recall'],
      tradeoffs: {
        pros: ['A small k keeps prompts fast and focused', 'Reranking surfaces the truly relevant card'],
        cons: ['Too small a k misses supporting detail', 'Too large a k adds noise and cost'],
      },
      watchout: 'Too many noisy chunks can push the right answer out of the model’s attention.',
    },
    {
      id: 'q-answer',
      chapterId: 'question',
      index: 3,
      stationId: 'writer',
      actor: 'answer',
      title: 'Write the answer',
      question: 'How is an answer produced — and when should it refuse?',
      summary:
        'The writer’s desk assembles a prompt: instructions, the user’s question, and the ranked chunks. It should base every claim on that context and cite its sources — or abstain when the context is not enough, or warn when the index is stale.',
      callout: 'The writer assembles a cited answer sheet — or an honest abstention.',
      flow: {
        input: 'Prompt (rules + question + chunks)',
        action: 'Grounded generation',
        output: 'Cited answer or abstention',
      },
      toggleGroups: [
        {
          label: 'Try',
          defaultIndex: 0,
          options: [
            {
              id: 'good',
              label: 'Fresh Index',
              effect:
                'Uses the best retrieved chunks. If none are relevant, the model must abstain.',
            },
            {
              id: 'missing',
              label: 'Missing Doc',
              effect: 'No relevant chunks — the model abstains: “I couldn’t find that in the provided docs.”',
            },
            {
              id: 'outdated',
              label: 'Stale Index',
              effect: 'Cites an outdated snapshot — a citation cannot make stale information correct.',
            },
          ],
        },
      ],
      terms: ['Prompt construction', 'Context window', 'Grounded generation', 'Abstention'],
      tradeoffs: {
        pros: ['Citations make claims auditable', 'Explicit abstention prevents confident guessing'],
        cons: ['Cannot fix stale or contradictory source documents', 'Long contexts can exceed the model’s window'],
      },
      watchout: 'Citations make verification easier, not infallible — re-index when documents change.',
    },
  ],
};

export const JOURNEY_CHAPTERS: JourneyChapter[] = [documentChapter, questionChapter];

export const JOURNEY_STEPS: JourneyStep[] = JOURNEY_CHAPTERS.flatMap((chapter) => chapter.steps);

export const JOURNEY_STEP_IDS: string[] = JOURNEY_STEPS.map((step) => step.id);

export function getChapter(id: ChapterId): JourneyChapter {
  return JOURNEY_CHAPTERS.find((chapter) => chapter.id === id) ?? JOURNEY_CHAPTERS[0];
}

export function getStep(chapterId: ChapterId, index: number): JourneyStep {
  const chapter = getChapter(chapterId);
  return chapter.steps[Math.max(0, Math.min(chapter.steps.length - 1, index))];
}

export function getStepById(id: string): JourneyStep | undefined {
  return JOURNEY_STEPS.find((step) => step.id === id);
}

export function getStepPosition(id: string): { chapterId: ChapterId; index: number } {
  const step = getStepById(id);
  if (step) return { chapterId: step.chapterId, index: step.index };
  return { chapterId: 'document', index: 0 };
}

/** Flat 0–7 position across both chapters, used for progress display. */
export function globalStepIndex(chapterId: ChapterId, index: number): number {
  const offset = JOURNEY_CHAPTERS.findIndex((chapter) => chapter.id === chapterId);
  return (offset < 0 ? 0 : offset * 4) + index;
}
