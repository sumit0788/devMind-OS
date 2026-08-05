import { EmbeddingService, CodeChunk } from '../embeddings/embeddingService.js';

export interface SearchMatch {
  chunkId: string;
  filePath: string;
  type: string;
  snippet: string;
  similarityScore: number;
}

export class SemanticSearch {
  static search(query: string, chunks: CodeChunk[], limit = 10): SearchMatch[] {
    const queryVector = EmbeddingService.generateVector(query);

    const matches: SearchMatch[] = chunks.map((chunk) => {
      const score = EmbeddingService.cosineSimilarity(queryVector, chunk.vector);
      return {
        chunkId: chunk.id,
        filePath: chunk.filePath,
        type: chunk.type,
        snippet: chunk.content,
        similarityScore: Math.round(score * 1000) / 1000,
      };
    });

    return matches
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .slice(0, limit);
  }
}
