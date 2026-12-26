export const GLOSSARY: Record<string, string> = {
  'Parametric memory':
    "Knowledge stored in a model's weights during training. It is fixed until the model is retrained.",
  'Non-parametric retrieval':
    'Looking up information from an external store at question time instead of relying only on the model’s weights.',
  Grounding: 'Basing an answer on retrieved evidence so its claims can be traced back to sources.',
  Chunking: 'Splitting a long document into smaller pieces that can be embedded and retrieved.',
  'Chunk overlap':
    'Repeating a small part of adjacent chunks so a fact split at a boundary is not lost.',
  'Metadata enrichment':
    'Attaching useful details—such as source, section, page, or date—to each chunk.',
  'Embedding model': 'A model that turns text into a vector representing its meaning.',
  'Cosine similarity':
    'A common way to measure how close two vectors are in direction, used as a similarity score.',
  'Vector space':
    'The coordinate space where embeddings live. Similar meanings tend to be near each other.',
  'Vector database': 'A database built to store vectors and find their nearest neighbours quickly.',
  'HNSW (approximate NN)':
    'Hierarchical Navigable Small World: a graph index that finds likely nearest neighbours without scanning every vector.',
  'Payload + metadata':
    'The original chunk text and labels stored beside its vector, used for context, filtering, and citations.',
  'Query embedding':
    'The vector created from the user’s question so it can be compared with chunk vectors.',
  'Hybrid search (dense + sparse)':
    'Combining semantic vector search with keyword search (often BM25) to catch both meaning and exact terms.',
  'Top-K & reranking':
    'Keeping the K best candidates, then reordering them so the most useful chunks reach the prompt first.',
  'Metadata filtering':
    'Restricting retrieval to chunks whose source, date, tenant, or other labels meet specific conditions.',
  'Prompt construction':
    'Assembling the instructions, user question, and retrieved chunks into the input sent to the generator.',
  'Context window':
    'The maximum amount of input and output text a model can consider at once.',
  'Grounded generation':
    'Writing an answer that stays supported by the supplied context—and citing it.',
  Abstention:
    'Saying the answer is not available in the provided sources instead of guessing.',
  Ingestion:
    'The step where raw files enter the library pipeline and get tagged before chunking.',
  'Source metadata':
    'Labels such as file name, section, page, or date attached to a document and inherited by its chunks.',
  'Natural-language query':
    'The plain-English question a user types, which is embedded and searched like any other text.',
  'Precision & recall':
    'Precision is the share of retrieved chunks that are actually relevant; recall is the share of relevant chunks that were found.',
};
