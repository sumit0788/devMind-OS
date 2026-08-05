import { Request, Response, NextFunction } from 'express';
import { RepoSummarizer } from '../intelligence/summary/repoSummarizer.js';
import { SemanticSearch } from '../intelligence/search/semanticSearch.js';
import { EmbeddingService } from '../intelligence/embeddings/embeddingService.js';
import { RepoScanner } from '../intelligence/scanner/repoScanner.js';
import { AstParser } from '../intelligence/ast/astParser.js';
import { ReasoningEngine } from '../intelligence/reasoning/reasoningEngine.js';
import { CodeExplainer } from '../intelligence/reasoning/codeExplainer.js';
import { DocGenerator } from '../intelligence/docs/docGenerator.js';
import { ApiError } from '../middleware/error.middleware.js';
import path from 'path';

export class ReasoningController {
  static async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = RepoSummarizer.summarize(process.cwd());
      res.status(200).json({
        success: true,
        data: summary,
      });
    } catch (error) {
      next(error);
    }
  }

  static async semanticSearch(req: Request, res: Response, next: NextFunction) {
    try {
      const { query } = req.body;
      if (!query) {
        throw new ApiError(400, 'Bad Request: query parameter is required');
      }

      const scan = RepoScanner.scanDirectory(process.cwd());
      const astResults = scan.files.slice(0, 30).map((f) => AstParser.parseFile(f.absolutePath));
      const chunks = EmbeddingService.chunkAndEmbed(scan.files, astResults);
      const matches = SemanticSearch.search(query, chunks, 10);

      res.status(200).json({
        success: true,
        data: {
          query,
          totalMatches: matches.length,
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async askQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const { question } = req.body;
      if (!question) {
        throw new ApiError(400, 'Bad Request: question is required');
      }

      const answer = ReasoningEngine.answerQuestion(question, process.cwd());

      res.status(200).json({
        success: true,
        data: answer,
      });
    } catch (error) {
      next(error);
    }
  }

  static async explainCode(req: Request, res: Response, next: NextFunction) {
    try {
      const { targetPath, symbolName } = req.body;
      const explanation = CodeExplainer.explainFileOrSymbol(
        targetPath || path.join(process.cwd(), 'src', 'App.tsx'),
        symbolName
      );

      res.status(200).json({
        success: true,
        data: explanation,
      });
    } catch (error) {
      next(error);
    }
  }

  static async analyzeImpact(req: Request, res: Response, next: NextFunction) {
    try {
      const { targetFilePath } = req.body;
      if (!targetFilePath) {
        throw new ApiError(400, 'Bad Request: targetFilePath is required');
      }

      const impact = ReasoningEngine.analyzeImpact(targetFilePath);

      res.status(200).json({
        success: true,
        data: impact,
      });
    } catch (error) {
      next(error);
    }
  }

  static async generateDocs(_req: Request, res: Response, next: NextFunction) {
    try {
      const docs = DocGenerator.generateDocs(process.cwd());
      res.status(200).json({
        success: true,
        data: docs,
      });
    } catch (error) {
      next(error);
    }
  }
}
