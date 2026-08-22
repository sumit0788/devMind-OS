import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';

export interface CodeSnippet {
  filePath: string;
  fileName: string;
  snippet: string;
  lineCount: number;
}

export class CodeSnippetExtractor {
  private static SECRET_PATTERNS = [
    /GEMINI_API_KEY\s*=\s*['"]?[a-zA-Z0-9_\-]+['"]?/gi,
    /OPENAI_API_KEY\s*=\s*['"]?[a-zA-Z0-9_\-]+['"]?/gi,
    /GITHUB_CLIENT_SECRET\s*=\s*['"]?[a-zA-Z0-9_\-]+['"]?/gi,
    /GOOGLE_CLIENT_SECRET\s*=\s*['"]?[a-zA-Z0-9_\-]+['"]?/gi,
    /JWT_SECRET\s*=\s*['"]?[a-zA-Z0-9_\-]+['"]?/gi,
    /DATABASE_URL\s*=\s*['"]?[^\s'"]+['"]?/gi,
    /bearer\s+[a-zA-Z0-9_\-\.]+/gi,
    /password\s*:\s*['"]?[^'"]+['"]?/gi,
    /secret\s*:\s*['"]?[^'"]+['"]?/gi,
  ];

  /**
   * Safely extract code snippets from target file path while redacting secrets
   */
  static extractSnippet(filePath: string, targetDir = process.cwd(), maxLines = 40): CodeSnippet | null {
    try {
      // Security Check: Block reading secrets or forbidden files
      const normalizedPath = filePath.toLowerCase();
      if (
        normalizedPath.includes('.env') ||
        normalizedPath.includes('node_modules') ||
        normalizedPath.includes('.git') ||
        normalizedPath.endsWith('.pem') ||
        normalizedPath.endsWith('.key')
      ) {
        return null;
      }

      // Resolve absolute file path
      let fullPath = filePath;
      if (!path.isAbsolute(filePath)) {
        fullPath = path.resolve(targetDir, filePath);
      }

      if (!fs.existsSync(fullPath)) {
        // Fallback: search for file in targetDir
        const fileName = path.basename(filePath);
        if (fs.existsSync(targetDir)) {
          const found = this.findFileRecursive(targetDir, fileName);
          if (found) fullPath = found;
          else return null;
        } else {
          return null;
        }
      }

      const content = fs.readFileSync(fullPath, 'utf-8');
      let lines = content.split('\n');

      // Take first maxLines or non-import functional code lines
      lines = lines.slice(0, maxLines);
      let snippetText = lines.join('\n');

      // Redact Secrets
      this.SECRET_PATTERNS.forEach((pattern) => {
        snippetText = snippetText.replace(pattern, '[REDACTED_SECRET]');
      });

      return {
        filePath: path.relative(targetDir, fullPath).replace(/\\/g, '/'),
        fileName: path.basename(fullPath),
        snippet: snippetText.trim(),
        lineCount: lines.length,
      };
    } catch (err: any) {
      logger.warn(`[CodeSnippetExtractor] Could not extract snippet for ${filePath}: ${err.message}`);
      return null;
    }
  }

  private static findFileRecursive(dir: string, fileName: string): string | null {
    try {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const full = path.join(dir, file);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
          if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
            const res = this.findFileRecursive(full, fileName);
            if (res) return res;
          }
        } else if (file.toLowerCase() === fileName.toLowerCase()) {
          return full;
        }
      }
    } catch {
      return null;
    }
    return null;
  }
}
