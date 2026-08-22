import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { logger } from '../../utils/logger.js';

export interface ArchiveExtractionResult {
  extractedPath: string;
  filesExtractedCount: number;
  timeMs: number;
}

export class GithubArchiveExtractor {
  static async downloadAndExtractArchive(
    owner: string,
    repo: string,
    destinationPath: string,
    token?: string
  ): Promise<ArchiveExtractionResult> {
    const startTime = Date.now();
    const cleanOwner = owner.trim();
    const cleanRepo = repo.trim().replace(/\.git$/i, '');

    logger.info(`[GithubArchiveExtractor] Initiating archive download fallback for ${cleanOwner}/${cleanRepo}...`);

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'DevMind-OS-Engine',
    };

    if (token && token.trim().length > 0) {
      headers['Authorization'] = `token ${token.trim()}`;
    }

    // Download URL Strategies
    const archiveUrls = [
      `https://api.github.com/repos/${cleanOwner}/${cleanRepo}/zipball`,
      `https://github.com/${cleanOwner}/${cleanRepo}/archive/refs/heads/main.zip`,
      `https://github.com/${cleanOwner}/${cleanRepo}/archive/refs/heads/master.zip`,
    ];

    let buffer: Buffer | null = null;
    let lastError: Error | null = null;

    for (const url of archiveUrls) {
      try {
        logger.info(`[GithubArchiveExtractor] Requesting repository zip from ${url}...`);
        const res = await fetch(url, {
          headers: url.includes('api.github.com') ? headers : { 'User-Agent': 'DevMind-OS-Engine' },
          redirect: 'follow',
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          lastError = new Error(`Archive download HTTP ${res.status} (${res.statusText}) from ${url}: ${errText.substring(0, 100)}`);
          logger.warn(`[GithubArchiveExtractor] ${lastError.message}`);
          continue;
        }

        const arrayBuffer = await res.arrayBuffer();
        const downloadedBuffer = Buffer.from(arrayBuffer);

        if (downloadedBuffer.length > 0) {
          buffer = downloadedBuffer;
          logger.info(`[GithubArchiveExtractor] Downloaded archive buffer (${buffer.length} bytes) from ${url}`);
          break;
        }
      } catch (fetchErr: any) {
        lastError = new Error(`Fetch network error connecting to ${url}: ${fetchErr.message}`);
        logger.warn(`[GithubArchiveExtractor] ${lastError.message}`);
      }
    }

    if (!buffer || buffer.length === 0) {
      throw lastError || new Error(`Failed to download repository archive for ${cleanOwner}/${cleanRepo} across all fallback endpoints.`);
    }

    const parentDir = path.dirname(destinationPath);
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }

    const tempZipPath = path.join(parentDir, `${cleanOwner}_${cleanRepo}_archive_${Date.now()}.zip`);

    try {
      fs.writeFileSync(tempZipPath, buffer);

      // Clean target destination directory
      if (fs.existsSync(destinationPath)) {
        try {
          fs.rmSync(destinationPath, { recursive: true, force: true });
        } catch {}
      }
      fs.mkdirSync(destinationPath, { recursive: true });

      // Decompress zip using AdmZip
      const zip = new AdmZip(tempZipPath);
      zip.extractAllTo(destinationPath, true);

      // Check if wrapper folder was created (e.g. owner-repo-hash/)
      const entries = fs.readdirSync(destinationPath);
      if (entries.length === 1) {
        const singleChild = path.join(destinationPath, entries[0]);
        if (fs.statSync(singleChild).isDirectory()) {
          logger.info(`[GithubArchiveExtractor] Flattening wrapper directory ${entries[0]}...`);
          const innerEntries = fs.readdirSync(singleChild);
          for (const item of innerEntries) {
            const srcPath = path.join(singleChild, item);
            const destPath = path.join(destinationPath, item);
            fs.renameSync(srcPath, destPath);
          }
          fs.rmdirSync(singleChild);
        }
      }

      // Count extracted files
      let filesExtractedCount = 0;
      const countFiles = (dir: string) => {
        try {
          const files = fs.readdirSync(dir, { withFileTypes: true });
          for (const f of files) {
            if (f.isDirectory()) countFiles(path.join(dir, f.name));
            else if (f.isFile()) filesExtractedCount++;
          }
        } catch {}
      };
      countFiles(destinationPath);

      if (filesExtractedCount === 0) {
        throw new Error(`Archive extraction succeeded but zero source files were extracted.`);
      }

      const timeMs = Date.now() - startTime;
      logger.info(`[GithubArchiveExtractor] Successfully extracted ${filesExtractedCount} files into ${destinationPath} in ${timeMs}ms.`);

      return {
        extractedPath: destinationPath,
        filesExtractedCount,
        timeMs,
      };
    } finally {
      try {
        if (fs.existsSync(tempZipPath)) {
          fs.unlinkSync(tempZipPath);
        }
      } catch {}
    }
  }
}
