export interface ScenarioChunk {
  id: string;
  /** Short label printed on the 3D chunk card, e.g. '§Rate Limits'. */
  label: string;
  /** One-line summary of what the chunk contains. */
  blurb: string;
  /** Source document the chunk came from. */
  source: string;
  /** Whether this chunk actually answers the running question. */
  relevant: boolean;
  /**
   * Illustrative coordinates in the 3D meaning space shown at the embedding
   * stop — hand-placed stand-ins for real model output, not computed vectors.
   * Chunks sharing a `cluster` label sit near each other.
   */
  meaning: { cluster: string; x: number; y: number; z: number };
}

export interface Scenario {
  id: string;
  name: string;
  question: string;
  /** Label shown on the 3D document token at intake. */
  documentLabel: string;
  /** The small set of chunk cards this scenario's document splits into. */
  chunks: ScenarioChunk[];
  /** The grounded answer when the corpus supports one, otherwise an abstention. */
  answer: string;
  answerable: boolean;
  exactIdentifierSensitive: boolean;
  memoryGuess: string;
  outdatedAnswer: string;
  /** Per-stop commentary keyed by journey step id — never positional. */
  stepNotes: Record<string, string>;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'rate-limit',
    name: 'API rate limit',
    question: "What's the rate limit for POST /v2/search?",
    documentLabel: 'API-Reference-v2.3.pdf',
    chunks: [
      {
        id: 'overview',
        label: '§Overview',
        blurb: 'API introduction and versioning notes',
        source: 'API Reference v2.3',
        relevant: false,
        meaning: { cluster: 'general reference', x: -1.75, y: 1.0, z: -0.85 },
      },
      {
        id: 'rate-limits',
        label: '§Rate Limits',
        blurb: '100 requests/minute per API key',
        source: 'API Reference v2.3',
        relevant: true,
        meaning: { cluster: 'limits & quotas', x: 0.85, y: 2.45, z: 0.65 },
      },
      {
        id: 'auth',
        label: '§Auth & Tokens',
        blurb: 'Bearer tokens and key scopes',
        source: 'API Reference v2.3',
        relevant: false,
        meaning: { cluster: 'identity & access', x: -0.55, y: 2.75, z: 1.0 },
      },
      {
        id: 'errors',
        label: '§Errors',
        blurb: 'HTTP status codes and retry hints',
        source: 'API Reference v2.3',
        relevant: false,
        meaning: { cluster: 'general reference', x: 1.55, y: 0.95, z: -0.55 },
      },
    ],
    answer: '100 requests/minute per API key (API Reference v2.3, §Rate Limits). [1]',
    answerable: true,
    exactIdentifierSensitive: true,
    memoryGuess: 'About 60 requests per minute—that is usually the default.',
    outdatedAnswer:
      '1,000 requests per minute per API key (API Reference v2.1, §Rate Limits). [1]',
    stepNotes: {
      'doc-intake':
        'A model relying only on training cannot know your private /v2/search endpoint — it has to be in a document first.',
      'doc-chunks':
        'The API reference is split into chunks with source metadata on every chunk.',
      'doc-embed':
        'Dense embeddings put “rate limit” near “throttling” and “quota”.',
      'doc-store':
        'The vector store keeps each chunk’s text and §Rate Limits metadata together in one record.',
      'q-arrive':
        'The question is embedded with the same model, so “rate limit” lands near the stored chunk.',
      'q-search':
        'Hybrid search boosts the chunk matching the literal path POST /v2/search.',
      'q-rank':
        'The §Rate Limits chunk outranks generic API overview pages for this question.',
      'q-answer':
        'The generator answers 100 req/min per API key and cites §Rate Limits. [1]',
    },
  },
  {
    id: 'auth-endpoint',
    name: 'Auth endpoint',
    question: 'Which endpoint returns an OAuth token?',
    documentLabel: 'Auth-Guide.pdf',
    chunks: [
      {
        id: 'overview',
        label: '§Overview',
        blurb: 'What the Auth Guide covers',
        source: 'Auth Guide',
        relevant: false,
        meaning: { cluster: 'general reference', x: -1.75, y: 1.0, z: -0.85 },
      },
      {
        id: 'tokens',
        label: '§Tokens',
        blurb: 'POST /v2/auth/token returns a bearer token',
        source: 'Auth Guide',
        relevant: true,
        meaning: { cluster: 'auth & sessions', x: 0.7, y: 2.4, z: 0.6 },
      },
      {
        id: 'sessions',
        label: '§Sessions',
        blurb: 'Session cookies and expiry rules',
        source: 'Auth Guide',
        relevant: false,
        meaning: { cluster: 'auth & sessions', x: 1.25, y: 2.0, z: 1.05 },
      },
      {
        id: 'errors',
        label: '§Errors',
        blurb: '401 vs 403 responses',
        source: 'Auth Guide',
        relevant: false,
        meaning: { cluster: 'errors & codes', x: 1.6, y: 0.95, z: -0.6 },
      },
    ],
    answer: 'POST /v2/auth/token returns a bearer token (Auth Guide, §Tokens). [1]',
    answerable: true,
    exactIdentifierSensitive: true,
    memoryGuess: 'POST /v1/auth returns the token—the old API used that path.',
    outdatedAnswer: 'POST /v1/auth/token returns the token (Auth Guide v1, §Tokens). [1]',
    stepNotes: {
      'doc-intake':
        'From memory, a model might confuse the old /v1/auth path with your current /v2 API.',
      'doc-chunks':
        'The Auth Guide is split into chunks; §Tokens stays together through overlap.',
      'doc-embed':
        'Dense embeddings put “OAuth token” near “bearer token” and “access token”.',
      'doc-store':
        'Each chunk payload keeps its section header, so §Tokens stays attached to its card.',
      'q-arrive':
        '“OAuth token” is embedded with the same model, landing near “bearer token” chunks.',
      'q-search':
        'The query vector pulls the §Tokens chunk out of the shared cabinet.',
      'q-rank':
        'Top-k retrieval puts the token endpoint chunk above generic auth pages.',
      'q-answer':
        'The generator cites POST /v2/auth/token with a [1] reference to §Tokens.',
    },
  },
  {
    id: 'webhook-retry',
    name: 'Webhook retries',
    question: 'How many times are failed webhooks retried?',
    documentLabel: 'Internal-API-Notes.pdf',
    chunks: [
      {
        id: 'webhooks',
        label: '§Webhooks',
        blurb: 'How webhook deliveries are signed',
        source: 'Internal API Notes',
        relevant: false,
        meaning: { cluster: 'operations', x: 0.85, y: 2.35, z: 0.7 },
      },
      {
        id: 'errors',
        label: '§Errors',
        blurb: 'Error envelope format',
        source: 'Internal API Notes',
        relevant: false,
        meaning: { cluster: 'operations', x: 1.35, y: 1.85, z: 0.15 },
      },
      {
        id: 'deploy',
        label: '§Deploy',
        blurb: 'Release checklist for v2',
        source: 'Internal API Notes',
        relevant: false,
        meaning: { cluster: 'release process', x: -0.85, y: 1.15, z: 1.15 },
      },
      {
        id: 'auth',
        label: '§Auth',
        blurb: 'Internal service tokens',
        source: 'Internal API Notes',
        relevant: false,
        meaning: { cluster: 'identity & access', x: -0.5, y: 2.6, z: -0.7 },
      },
    ],
    answer: "I couldn't find that in the provided docs.",
    answerable: false,
    exactIdentifierSensitive: false,
    memoryGuess: 'Failed webhooks are retried three times with a short delay.',
    outdatedAnswer:
      'Failed webhooks are retried five times (Internal API Notes v1, §Webhooks). [1]',
    stepNotes: {
      'doc-intake':
        'A model guessing from memory might invent a plausible retry count.',
      'doc-chunks':
        'No chunk in the corpus mentions webhook retry policies — the cards simply do not exist.',
      'doc-embed':
        'The question’s embedding will land in an empty region — no chunk is close in meaning.',
      'doc-store':
        'The index stores what exists; it cannot store an answer that was never written down.',
      'q-arrive':
        'The retry question is embedded like any other — but its vector has no neighbours.',
      'q-search':
        'The cabinet returns nearest neighbours, yet every one falls below the relevance threshold.',
      'q-rank':
        'After low-relevance hits are filtered out, the sorting tray stays empty — on purpose.',
      'q-answer':
        'The grounding rule makes the model abstain instead of inventing a retry count.',
    },
  },
];
