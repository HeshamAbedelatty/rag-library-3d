export interface Scenario {
  id: string;
  name: string;
  question: string;
  answer: string;
  stageNotes: string[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'rate-limit',
    name: 'API rate limit',
    question: "What's the rate limit for POST /v2/search?",
    answer: '100 requests/minute per API key (API Reference v2.3, §Rate Limits). [1]',
    stageNotes: [
      'A memory-only LLM has never seen your internal /v2/search endpoint.',
      'The API Reference is chunked (~512 tokens) with source metadata on every chunk.',
      'Dense embeddings place “rate limit” near “throttling” and “quota” in vector space.',
      'The vector store returns the chunk containing the exact §Rate Limits table.',
      'Hybrid search boosts the chunk matching the literal path POST /v2/search.',
      'The generator answers “100 req/min per API key” and cites §Rate Limits. [1]',
    ],
  },
  {
    id: 'auth-endpoint',
    name: 'Auth endpoint',
    question: 'Which endpoint returns an OAuth token?',
    answer: 'POST /v2/auth/token returns a bearer token (Auth Guide, §Tokens). [1]',
    stageNotes: [
      'From memory, an LLM might confuse /v1/auth with your current /v2 API.',
      'The Auth Guide is split into chunks; §Tokens keeps grant types together via overlap.',
      '“OAuth token” embeds close to “bearer token” and “access token” semantically.',
      'Each chunk payload stores its section header, so §Tokens stays attached.',
      'Top-k retrieval surfaces the token endpoint chunk above generic auth pages.',
      'The generator cites POST /v2/auth/token with a [1] reference to §Tokens.',
    ],
  },
  {
    id: 'webhook-retry',
    name: 'Webhook retries',
    question: 'How many times are failed webhooks retried?',
    answer: "I couldn't find that in the provided API docs.",
    stageNotes: [
      'An LLM guessing from memory might invent a plausible retry count.',
      'No chunk in the corpus mentions webhook retry policies.',
      'The query embedding lands in an empty region of vector space.',
      'ANN search returns neighbors, but all below the relevance threshold.',
      'Top-k is empty after filtering — nothing reaches the generator.',
      'The grounding rule forces abstention instead of a hallucinated number.',
    ],
  },
];
