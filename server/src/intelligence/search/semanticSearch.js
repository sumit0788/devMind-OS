import { EmbeddingService } from '../embeddings/embeddingService.js';

export class SemanticSearch {
  static search(query, chunks, limit = 10) {
    const queryVector = EmbeddingService.generateVector(query);

    const matches = chunks.map((chunk) => {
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
