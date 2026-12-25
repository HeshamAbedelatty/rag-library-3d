export interface Scenario {
  id: string;
  name: string;
  question: string;
  answer: string;
  stageNotes: string[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'vacation',
    name: 'Vacation days',
    question: 'How many paid days off do I get each year?',
    answer: 'Full-time employees earn 25 vacation days annually (Employee Handbook, p. 4). [1]',
    stageNotes: [
      'Without the library, an AI can only guess a generic number.',
      'Handbook p. 4 is split into a clean card keeping the full-time rule together.',
      '“Paid days off” lands right next to “vacation days” on the topic map.',
      'The catalog drawer stores the exact p. 4 text alongside its coordinate.',
      'The librarian filters to HR and ranks Employee Handbook p. 4 at #1.',
      'The writer answers “25 vacation days” and pins [1] back to p. 4.',
    ],
  },
  {
    id: 'form',
    name: 'Form HR-402',
    question: 'How do I submit Form HR-402?',
    answer: 'Upload Form HR-402 in the HR Portal under Leave Requests (HR Forms Guide, p. 11). [1]',
    stageNotes: [
      'An AI from memory has no idea what your internal Form HR-402 is.',
      'The HR Forms Guide is cut into cards with form IDs kept in metadata tags.',
      'Meaning search sees “HR form” — close to HR-402, HR-408, and HR-409.',
      'The catalog stores both the meaning dot and the exact “HR-402” text.',
      'Hybrid search (Meaning + Exact Words) puts HR-402 above HR-409.',
      'The writer gives the portal steps and cites HR Forms Guide, p. 11. [1]',
    ],
  },
  {
    id: 'pet',
    name: 'Pet policy',
    question: 'Can I bring my dog to the office?',
    answer: 'I couldn’t find that in the provided handbook.',
    stageNotes: [
      'An AI guessing from memory might invent a friendly “yes” or “no.”',
      'None of the company handbook cards mention office pets or dogs.',
      'The question lands in an empty corner of the topic map far from HR cards.',
      'The catalog has no matching pet-policy card to pull.',
      'The librarian returns no strong matches above the relevance threshold.',
      'Following its grounding rule, the writer honestly says it couldn’t find it.',
    ],
  },
];
