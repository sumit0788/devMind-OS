import fs from 'fs';
import path from 'path';

export interface ScannedFile {
  relativePath: string;
  absolutePath: string;
  sizeBytes: number;
  extension: string;
  linesOfCode: number;
}

export interface ScanResult {
  totalFiles: number;
  totalFolders: number;
  totalLOC: number;
  files: ScannedFile[];
  extensionCounts: Record<string, number>;
  largestFiles: { path: string; sizeBytes: number; loc: number }[];
}

export class RepoScanner {
  private static IGNORED_DIRS = new Set([
    'node_modules',
    'dist',
    'build',
    'coverage',
    '.git',
    '.next',
    '.turbo',
    'vendor',
    'target',
    'bin',
    'obj',
    '__pycache__',
    '.idea',
    '.vscode',
  ]);

  private static TEXT_EXTENSIONS = new Set([
    '.ts',
    '.tsx',
    '.js',
    '.jsx',
    '.json',
    '.py',
    '.go',
    '.rs',
    '.java',
    '.php',
    '.cpp',
    '.c',
    '.h',
    '.hpp',
    '.cs',
    '.css',
    '.scss',
    '.html',
    '.md',
    '.yaml',
    '.yml',
    '.xml',
    '.sh',
    '.env',
    '.sql',
    '.graphql',
    '.prisma',
  ]);

  static scanDirectory(dirPath: string): ScanResult {
    let totalFiles = 0;
    let totalFolders = 0;
    let totalLOC = 0;
    const files: ScannedFile[] = [];
    const extensionCounts: Record<string, number> = {};

    const walk = (currentDir: string) => {
      const entries = fs.readdirSync(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        const relativePath = path.relative(dirPath, fullPath).replace(/\\/g, '/');

        if (entry.isDirectory()) {
          if (this.IGNORED_DIRS.has(entry.name)) continue;
          totalFolders++;
          walk(fullPath);
        } else if (entry.isFile()) {
          totalFiles++;
          const ext = path.extname(entry.name).toLowerCase() || '.noext';
          extensionCounts[ext] = (extensionCounts[ext] || 0) + 1;

          let loc = 0;
          let sizeBytes = 0;
          try {
            const stats = fs.statSync(fullPath);
            sizeBytes = stats.size;
            // Only count lines for text files under 1MB
            if (this.TEXT_EXTENSIONS.has(ext) && sizeBytes < 1024 * 1024) {
              const content = fs.readFileSync(fullPath, 'utf8');
              loc = content.split('\n').length;
            }
          } catch (e) {
            loc = 0;
          }

          totalLOC += loc;
          files.push({
            relativePath,
            absolutePath: fullPath,
            sizeBytes,
            extension: ext,
            linesOfCode: loc,
          });
        }
      }
    };

    walk(dirPath);

    const largestFiles = [...files]
      .sort((a, b) => b.sizeBytes - a.sizeBytes)
      .slice(0, 10)
      .map((f) => ({ path: f.relativePath, sizeBytes: f.sizeBytes, loc: f.linesOfCode }));

    return {
      totalFiles,
      totalFolders,
      totalLOC,
      files,
      extensionCounts,
      largestFiles,
    };
  }
}
