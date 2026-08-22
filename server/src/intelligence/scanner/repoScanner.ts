import fs from 'fs';
import path from 'path';

export interface FileMetadata {
  absolutePath: string;
  relativePath: string;
  sizeBytes: number;
  linesOfCode: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
  extension: string;
}

export type ScannedFile = FileMetadata;

export interface ScanResult {
  totalFiles: number;
  totalFolders: number;
  totalLOC: number;
  totalCodeLOC: number;
  totalCommentLOC: number;
  totalBlankLOC: number;
  largestFile: { name: string; path: string; loc: number };
  largestFolder: { name: string; path: string; loc: number };
  largestFiles?: FileMetadata[];
  averageFileSizeLoc: number;
  files: FileMetadata[];
  folderLocMap: Record<string, number>;
}

export class RepoScanner {
  private static IGNORED_FOLDERS = new Set([
    'node_modules',
    '.git',
    'dist',
    'build',
    '.next',
    '.cache',
    'coverage',
    'venv',
    '__pycache__',
    '.venv',
    'target',
    'bin',
    'obj',
    '.idea',
    '.vscode',
    'vendor',
    '.turbo',
    '.angular',
    '.svelte-kit',
    '.output',
  ]);

  private static BINARY_EXTENSIONS = new Set([
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.ico',
    '.svg',
    '.webp',
    '.pdf',
    '.zip',
    '.tar',
    '.gz',
    '.7z',
    '.exe',
    '.dll',
    '.so',
    '.dylib',
    '.woff',
    '.woff2',
    '.ttf',
    '.eot',
    '.mp3',
    '.mp4',
    '.mov',
    '.avi',
    '.pyc',
    '.class',
    '.o',
    '.obj',
    '.db',
    '.sqlite',
    '.sqlite3',
    '.pkl',
    '.h5',
    '.onnx',
    '.pt',
    '.pth',
  ]);

  static scanDirectory(dirPath: string): ScanResult {
    const files: FileMetadata[] = [];
    const folderLocMap: Record<string, number> = {};
    const processedPaths = new Set<string>();
    let folderCount = 0;

    const walk = (currentPath: string) => {
      let entries: fs.Dirent[] = [];
      try {
        entries = fs.readdirSync(currentPath, { withFileTypes: true });
      } catch (err) {
        return;
      }

      for (const entry of entries) {
        const fullPath = path.join(currentPath, entry.name);
        
        // Prevent duplicate processing or circular symlink loops
        if (processedPaths.has(fullPath.toLowerCase())) continue;
        processedPaths.add(fullPath.toLowerCase());

        if (entry.isDirectory()) {
          if (this.IGNORED_FOLDERS.has(entry.name.toLowerCase()) || entry.name.startsWith('.')) continue;
          folderCount++;
          walk(fullPath);
        } else if (entry.isFile()) {
          const relPath = path.relative(dirPath, fullPath);
          const ext = path.extname(entry.name).toLowerCase();
          const lowerName = entry.name.toLowerCase();

          // Exclude binary assets, minified bundles, map files, datasets, and lockfiles from source line metrics
          const isMinifiedOrBundle =
            lowerName.endsWith('.min.js') ||
            lowerName.endsWith('.min.css') ||
            lowerName.endsWith('.map') ||
            lowerName.endsWith('.bundle.js') ||
            lowerName.endsWith('.chunk.js');

          const isLockOrData =
            lowerName.endsWith('-lock.json') ||
            lowerName.endsWith('.lock') ||
            lowerName.endsWith('.csv') ||
            lowerName.endsWith('.parquet') ||
            lowerName === '.gitignore' ||
            lowerName === '.ds_store' ||
            lowerName.startsWith('.env');

          if (this.BINARY_EXTENSIONS.has(ext) || isMinifiedOrBundle || isLockOrData) {
            continue;
          }

          try {
            const stats = fs.statSync(fullPath);
            // Skip large binary/generated files > 1MB
            if (stats.size > 1024 * 1024) continue;

            const content = fs.readFileSync(fullPath, 'utf-8');
            const lines = content.split('\n');

            let codeLines = 0;
            let commentLines = 0;
            let blankLines = 0;

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) {
                blankLines++;
              } else if (
                trimmed.startsWith('//') ||
                trimmed.startsWith('#') ||
                trimmed.startsWith('/*') ||
                trimmed.startsWith('*') ||
                trimmed.startsWith('<!--')
              ) {
                commentLines++;
              } else {
                codeLines++;
              }
            }

            const totalLoc = lines.length;

            files.push({
              absolutePath: fullPath,
              relativePath: relPath,
              sizeBytes: stats.size,
              linesOfCode: totalLoc,
              codeLines,
              commentLines,
              blankLines,
              extension: ext,
            });

            const topFolder = relPath.includes(path.sep) ? relPath.split(path.sep)[0] + '/' : 'root/';
            folderLocMap[topFolder] = (folderLocMap[topFolder] || 0) + totalLoc;
          } catch (err) {
            // Ignore unreadable binary/encoded files
          }
        }
      }
    };

    walk(dirPath);

    const totalFiles = files.length;
    const totalLOC = files.reduce((acc, f) => acc + f.linesOfCode, 0);
    const totalCodeLOC = files.reduce((acc, f) => acc + f.codeLines, 0);
    const totalCommentLOC = files.reduce((acc, f) => acc + f.commentLines, 0);
    const totalBlankLOC = files.reduce((acc, f) => acc + f.blankLines, 0);

    const sortedFiles = [...files].sort((a, b) => b.linesOfCode - a.linesOfCode);

    let largestFile = { name: 'None', path: '', loc: 0 };
    if (sortedFiles.length > 0) {
      largestFile = {
        name: path.basename(sortedFiles[0].relativePath),
        path: sortedFiles[0].relativePath,
        loc: sortedFiles[0].linesOfCode,
      };
    }

    let largestFolder = { name: 'root/', path: 'root/', loc: 0 };
    for (const [folderName, folderLoc] of Object.entries(folderLocMap)) {
      if (folderLoc > largestFolder.loc) {
        largestFolder = { name: folderName, path: folderName, loc: folderLoc };
      }
    }

    const averageFileSizeLoc = totalFiles > 0 ? Math.round(totalLOC / totalFiles) : 0;

    return {
      totalFiles,
      totalFolders: Math.max(1, folderCount),
      totalLOC,
      totalCodeLOC,
      totalCommentLOC,
      totalBlankLOC,
      largestFile,
      largestFolder,
      largestFiles: sortedFiles.slice(0, 10),
      averageFileSizeLoc,
      files,
      folderLocMap,
    };
  }
}
