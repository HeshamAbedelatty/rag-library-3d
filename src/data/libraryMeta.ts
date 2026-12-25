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
    title: 'Smart Library Overview',
    description: 'Contrasts an AI guessing from memory with an AI looking up 3 real library cards first.',
    stageIndex: 0,
  },
  'card-cutting': {
    title: 'Card-Cutting Desk',
    description: 'Cuts long handbooks into bite-sized index cards while repeating a small overlap.',
    stageIndex: 1,
  },
  'topic-map': {
    title: 'Topic Map',
    description: 'Places cards with similar meanings near each other, even when the words differ.',
    stageIndex: 2,
  },
  'card-catalog': {
    title: 'Smart Card Catalog',
    description: 'Stores fast shortcut layers together with each card’s full text and page label.',
    stageIndex: 3,
  },
  librarian: {
    title: 'Helpful Librarian',
    description: 'Filters by department, searches the catalog, and sorts the top 3 cards onto a tray.',
    stageIndex: 4,
  },
  'writer-desk': {
    title: 'Writer Desk',
    description: 'Reads only the supplied cards, writes the answer, and pins [1] [2] citations.',
    stageIndex: 5,
  },
};

export const FAILURE_CHIPS: FailureChipMeta[] = [
  {
    id: 'bad-cut',
    label: 'Bad Card Cut',
    detail: 'Cutting without overlap can split a rule in half, leaving the answer incomplete.',
    stageIndex: 1,
    partId: 'card-cutting',
  },
  {
    id: 'wrong-map',
    label: 'Wrong Map / Opposite Words',
    detail: 'Using mismatched topic maps or confusing “yes” vs “not allowed” puts wrong cards nearby.',
    stageIndex: 2,
    partId: 'topic-map',
  },
  {
    id: 'cluttered-cards',
    label: 'Missed or Cluttered Cards',
    detail: 'Fetching too few cards misses the fact; fetching too many buries it in clutter.',
    stageIndex: 4,
    partId: 'librarian',
  },
  {
    id: 'outdated-page',
    label: 'Outdated Page / Bad Guess',
    detail: 'If the handbook page is stale or missing, citations alone cannot make the answer right.',
    stageIndex: 5,
    partId: 'writer-desk',
  },
];

export const STAGE_QUIZZES: StageQuiz[] = [
  {
    question: 'What is the main job of RAG?',
    options: [
      'Make the AI memorize files forever',
      'Look up relevant pages at the moment you ask',
      'Delete old company documents',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — RAG hands the AI relevant pages right when you ask.',
    incorrectFeedback: 'Not quite. RAG looks up relevant sources at question time instead of memorizing.',
  },
  {
    question: 'Why do we add a small overlap between neighboring index cards?',
    options: [
      'To keep sentences and context from getting cut in half',
      'To make the files twice as slow to search',
      'To hide page numbers from the writer',
    ],
    correctIndex: 0,
    correctFeedback: 'Correct — overlap keeps ideas whole across card boundaries.',
    incorrectFeedback: 'Not quite. Overlap prevents important sentences from being sliced in two.',
  },
  {
    question: 'How does the topic map match “paid time off” with “vacation days”?',
    options: [
      'By counting identical letters only',
      'By placing similar meanings close together',
      'By sorting cards alphabetically',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — meaning coordinates group synonyms side by side.',
    incorrectFeedback: 'Not quite. Meaning coordinates group ideas that mean the same thing.',
  },
  {
    question: 'What must each card catalog drawer keep besides the fast shortcut coordinate?',
    options: [
      'Only the file size in bytes',
      'The full card text and source page label',
      'A random password',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — the writer needs the real text and page label to write & cite.',
    incorrectFeedback: 'Not quite. The drawer must store the original card text and page label.',
  },
  {
    question: 'Which search style works best when a question includes an exact code like HR-402?',
    options: [
      'Meaning search + exact word search together',
      'Randomly picking 1 card',
      'Turning off all filters',
    ],
    correctIndex: 0,
    correctFeedback: 'Correct — hybrid search combines meaning with exact code matching.',
    incorrectFeedback: 'Not quite. Combining meaning search with exact word search puts HR-402 first.',
  },
  {
    question: 'If no library card answers the user’s question, what should the writer do?',
    options: [
      'Invent a plausible policy anyway',
      'Say “I couldn’t find that in the provided handbook”',
      'Cite a random unrelated page',
    ],
    correctIndex: 1,
    correctFeedback: 'Correct — honest abstention prevents confident hallucinations.',
    incorrectFeedback: 'Not quite. A grounded writer should admit when the source library lacks the answer.',
  },
];
