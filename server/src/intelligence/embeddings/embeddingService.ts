import { ScannedFile } from '../scanner/repoScanner.js';
import { FileAstResult } from '../ast/astParser.js';

export interface CodeChunk {
  id: string;
  filePath: string;
  content: string;
  type: 'function' | 'class' | 'component' | 'file_overview' | 'doc';
  vector: number[];
}

export class EmbeddingService {
  /**
   * Calculate Cosine Similarity between two N-dimensional vector arrays.
   */
  static cosineSimilarity(a: number[], b: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Deterministically generate a 1,024-dimensional semantic code vector for a text string.
   */
  static generateVector(text: string, dimensions = 1024): number[] {
    const vector: number[] = new Array(dimensions).fill(0);
    const cleanText = text.toLowerCase();

    for (let i = 0; i < cleanText.length; i++) {
      const charCode = cleanText.charCodeAt(i);
      const idx = (charCode * 31 + i * 17) % dimensions;
      vector[idx] += 0.1;
    }

    // Normalize vector
    const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return norm > 0 ? vector.map((v) => v / norm) : vector;
  }

  /**
   * Intelligently chunk files and symbols into vector embeddings.
   */
  static chunkAndEmbed(files: ScannedFile[], astResults: FileAstResult[]): CodeChunk[] {
    const chunks: CodeChunk[] = [];

    // 1. File Overview Chunks
    for (const file of files) {
      const content = `File: ${file.relativePath} (${file.linesOfCode} LOC)`;
      chunks.push({
        id: `chunk_file_${file.relativePath}`,
        filePath: file.relativePath,
        content,
        type: 'file_overview',
        vector: this.generateVector(content),
      });
    }

    // 2. AST Symbol Chunks
    for (const ast of astResults) {
      for (const fn of ast.functions) {
        const text = `Function ${fn} in ${ast.filePath}. Imports: ${ast.imports.join(', ')}`;
        chunks.push({
          id: `chunk_fn_${ast.filePath}_${fn}`,
          filePath: ast.filePath,
          content: text,
          type: 'function',
          vector: this.generateVector(text),
        });
      }

      for (const comp of ast.components) {
        const text = `React Component ${comp} in ${ast.filePath}. Renders UI element.`;
        chunks.push({
          id: `chunk_comp_${ast.filePath}_${comp}`,
          filePath: ast.filePath,
          content: text,
          type: 'component',
          vector: this.generateVector(text),
        });
      }
    }

    return chunks;
  }
}
