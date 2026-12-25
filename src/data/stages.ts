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
    title: 'Welcome to the Smart Library',
    question: 'Why not just ask an AI from memory?',
    summary:
      'RAG does not teach the AI to memorize your files forever. It hands the AI the right pages at the moment you ask.',
    flow: {
      input: 'Your question',
      action: 'Look up 3 matching cards',
      output: 'Cited answer',
    },
    toggleGroups: [
      {
        label: 'Compare',
        defaultIndex: 1,
        options: [
          {
            id: 'memory',
            label: 'Memory Only',
            effect: 'AI guesses from general training with no private files.',
          },
          {
            id: 'library',
            label: 'Library Lookup',
            effect: 'AI checks 3 real index cards first and cites exact pages.',
          },
        ],
      },
    ],
    terms: ['Retrieval-Augmented Generation (RAG)', 'Grounding', 'Open-book AI'],
    tradeoffs: {
      pros: ['No expensive retraining when files change', 'Answers point back to real pages'],
      cons: ['Needs a clean search step before writing', 'Still depends on up-to-date documents'],
    },
    watchout: 'Memory-only answers can sound confident even when they invent a policy.',
  },
  {
    id: 'card-cutting',
    wing: 'prep',
    wingLabel: 'Prep Room — Set Up Once',
    title: 'Preparing the Books & Index Cards',
    question: 'How do we turn long files into searchable bites?',
    summary:
      'Long files are split into bite-sized index cards. A small overlap repeats the end of one card on the next so sentences never get cut in half.',
    flow: {
      input: 'Long PDFs & handbooks',
      action: 'Cut into overlapping cards',
      output: 'Labeled index cards',
    },
    toggleGroups: [
      {
        label: 'Card size',
        defaultIndex: 1,
        options: [
          {
            id: 'tiny',
            label: 'Too Tiny',
            effect: 'Tiny fragments lose who or what the sentence is about.',
          },
          {
            id: 'just-right',
            label: 'Just Right (Overlap)',
            effect: 'Bite-sized cards with a sticky-note overlap keep context intact.',
          },
          {
            id: 'huge',
            label: 'Too Big',
            effect: 'Giant pages mix unrelated topics and crowd the writer.',
          },
        ],
      },
    ],
    terms: ['Chunking', 'Chunk overlap', 'Metadata tags (book, page, date)'],
    tradeoffs: {
      pros: ['Focused cards are easy to match', 'Page and date tags enable quick filtering'],
      cons: ['Poor cut points can split an answer across cards', 'More overlap adds a little extra storage'],
    },
    watchout: 'Cards that are too small lose the story; cards that are too large bury the key fact.',
  },
  {
    id: 'topic-map',
    wing: 'prep',
    wingLabel: 'Prep Room — Set Up Once',
    title: 'Grouping Cards by Meaning',
    question: 'How does the library find answers when words do not match?',
    summary:
      'Instead of only counting matching words, each card gets a meaning coordinate on a topic map so “paid time off” sits right beside “vacation days.”',
    flow: {
      input: 'Index card text',
      action: 'Place on meaning map',
      output: 'Topic coordinates',
    },
    toggleGroups: [
      {
        label: 'Matching view',
        defaultIndex: 1,
        options: [
          {
            id: 'words',
            label: 'Exact Words Only',
            effect: 'Misses “vacation days” if you asked about “paid time off.”',
          },
          {
            id: 'synonym',
            label: 'Synonym Match (“time off” ↔ “vacation”)',
            effect: 'Clusters cards with similar meaning close together on the map.',
          },
        ],
      },
    ],
    terms: ['Embeddings', 'Semantic similarity', 'Vector space'],
    tradeoffs: {
      pros: ['Finds answers phrased with different words', 'Works naturally for everyday questions'],
      cons: ['Questions and cards must use the exact same map', 'Can confuse exact codes like HR-402 vs HR-409'],
    },
    watchout: 'If your question uses a different map than your cards, the coordinates will not line up.',
  },
  {
    id: 'card-catalog',
    wing: 'prep',
    wingLabel: 'Prep Room — Set Up Once',
    title: 'The Smart Card Catalog',
    question: 'Where are the cards stored so search stays fast?',
    summary:
      'A smart catalog drawer keeps each card’s coordinate dot together with its real text and book page, plus fast shortcut layers so search never checks every card one by one.',
    flow: {
      input: 'Cards + coordinates',
      action: 'File in shortcut index',
      output: 'Fast searchable catalog',
    },
    toggleGroups: [
      {
        label: 'Highlight',
        defaultIndex: 0,
        options: [
          {
            id: 'contents',
            label: 'Full Card Contents',
            effect: 'Every drawer holds the dot, full original text, and page label.',
          },
          {
            id: 'shortcuts',
            label: 'Fast Shortcut Layers',
            effect: 'Stacked guide layers jump straight to the right neighborhood.',
          },
        ],
      },
    ],
    terms: ['Vector store', 'Approximate Nearest Neighbor (HNSW)', 'Stored payload'],
    tradeoffs: {
      pros: ['Finds close matches in milliseconds across millions of cards', 'Keeps source text ready for the writer'],
      cons: ['Needs extra memory for fast shortcut layers', 'Filters must still respect department tags'],
    },
    watchout: 'Coordinates alone cannot write an answer — the drawer must keep the real card text too.',
  },
  {
    id: 'librarian',
    wing: 'reading',
    wingLabel: 'Reading Room — Every Time You Ask',
    title: 'Asking the Librarian',
    question: 'What happens the moment you ask a question?',
    summary:
      'Your question goes onto the same topic map, passes a department filter, pulls the top matching cards, and puts the strongest match on top.',
    flow: {
      input: 'Question + filter',
      action: 'Search & sort top cards',
      output: 'Top-3 sorting tray',
    },
    toggleGroups: [
      {
        label: 'Cards fetched',
        defaultIndex: 0,
        options: [
          {
            id: 'top3',
            label: '3 (Focused)',
            effect: 'Clean tray with the 3 most relevant cards on top.',
          },
          {
            id: 'top6',
            label: '6 (Cluttered)',
            effect: 'Extra low-relevance cards crowd the tray and distract the writer.',
          },
        ],
      },
      {
        label: 'Search style',
        defaultIndex: 1,
        options: [
          {
            id: 'meaning',
            label: 'Meaning Only',
            effect: 'Great for synonyms, but can confuse codes like HR-402 and HR-409.',
          },
          {
            id: 'hybrid',
            label: 'Meaning + Exact Words',
            effect: 'Combines meaning with exact code matching so HR-402 lands first.',
          },
        ],
      },
    ],
    terms: ['Query embedding', 'Metadata filtering', 'Top-K & Reranking', 'Hybrid search'],
    tradeoffs: {
      pros: ['Filtering removes wrong departments immediately', 'Hybrid search handles both synonyms and exact IDs'],
      cons: ['Too few cards can miss a detail', 'Too many cards add noise and slow reading'],
    },
    watchout: 'For form numbers or SKUs like HR-402, meaning search alone can pick the wrong code.',
  },
  {
    id: 'writer-desk',
    wing: 'reading',
    wingLabel: 'Reading Room — Every Time You Ask',
    title: 'Writing the Cited Answer',
    question: 'How does the AI write the answer — and can it still be wrong?',
    summary:
      'The writer reads only the chosen cards, writes a clear answer, and pins [1] [2] citation strings back to the exact pages. If the book is missing or stale, it should say “I couldn’t find this.”',
    flow: {
      input: 'Rules + question + 3 cards',
      action: 'Write grounded answer',
      output: 'Answer with [1] [2] links',
    },
    toggleGroups: [
      {
        label: 'Try',
        defaultIndex: 0,
        options: [
          {
            id: 'good',
            label: 'Good Handbook',
            effect: 'Clear answer with accurate [1] page citations.',
          },
          {
            id: 'missing',
            label: 'Missing Topic',
            effect: 'No matching card found — honest writer says “I couldn’t find that.”',
          },
          {
            id: 'outdated',
            label: 'Outdated Page',
            effect: 'Cites an old 2021 handbook page — citations alone do not fix stale files.',
          },
        ],
      },
    ],
    terms: ['Prompt construction', 'Grounded LLM generation', 'Citations & abstention'],
    tradeoffs: {
      pros: ['Readers can verify every claim in seconds', 'Clear rules encourage honest “I don’t know” replies'],
      cons: ['Cannot fix outdated or contradictory source files', 'Writer can still misread a complex table'],
    },
    watchout: 'Citations make checking easy, not infallible — always keep your source library current.',
  },
];
