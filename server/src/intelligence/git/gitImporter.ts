import { simpleGit, SimpleGit, DefaultLogFields } from 'simple-git';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { logger } from '../../utils/logger.js';

export interface GitCommitItem {
  hash: string;
  message: string;
  author: string;
  date: string;
}

export interface GitRepositoryMetadata {
  repoPath: string;
  defaultBranch: string;
  totalCommits: number;
  latestCommitHash: string;
  latestCommitMessage: string;
  recentCommits: GitCommitItem[];
  cloneTimeMs: number;
}

export interface GitResolution {
  binaryPath: string;
  version: string;
}

export class GitImporter {
  private static resolvedGit: GitResolution | null = null;

  static resolveGitBinary(): GitResolution {
    if (this.resolvedGit) {
      return this.resolvedGit;
    }

    if (process.platform === 'win32') {
      // 1. Try default PATH
      try {
        const ver = execSync('git --version', { stdio: 'pipe', encoding: 'utf-8' }).trim();
        if (ver.toLowerCase().includes('git version')) {
          this.resolvedGit = { binaryPath: 'git', version: ver };
          logger.info(`[GitImporter] Git executable: git (from PATH)`);
          logger.info(`[GitImporter] Git version: ${ver}`);
          return this.resolvedGit;
        }
      } catch {}

      // 2. Try standard Windows installation paths
      const candidatePaths = [
        'C:\\Program Files\\Git\\cmd\\git.exe',
        'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
        'C:\\Program Files\\Git\\bin\\git.exe',
      ];

      for (const p of candidatePaths) {
        if (fs.existsSync(p)) {
          try {
            const ver = execSync(`"${p}" --version`, { stdio: 'pipe', encoding: 'utf-8' }).trim();
            if (ver.toLowerCase().includes('git version')) {
              this.resolvedGit = { binaryPath: p, version: ver };
              logger.info(`[GitImporter] Git executable: ${p}`);
              logger.info(`[GitImporter] Git version: ${ver}`);
              return this.resolvedGit;
            }
          } catch {}
        }
      }
    } else {
      try {
        const ver = execSync('git --version', { stdio: 'pipe', encoding: 'utf-8' }).trim();
        if (ver.toLowerCase().includes('git version')) {
          this.resolvedGit = { binaryPath: 'git', version: ver };
          logger.info(`[GitImporter] Git executable: git`);
          logger.info(`[GitImporter] Git version: ${ver}`);
          return this.resolvedGit;
        }
      } catch {}
    }

    throw new Error('Git executable not found on backend host system.');
  }

  static sanitizeUrl(url: string): string {
    return url.replace(/https:\/\/[^@]+@/g, 'https://ghp_****REDACTED****@');
  }

  static prepareDestination(destinationPath: string) {
    const parentDir = path.dirname(destinationPath);
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }

    if (fs.existsSync(destinationPath)) {
      try {
        fs.rmSync(destinationPath, { recursive: true, force: true });
      } catch (rmErr: any) {
        logger.warn(`[GitImporter] Destination cleanup attempt warning: ${rmErr.message}`);
      }
    }

    if (fs.existsSync(destinationPath)) {
      throw new Error(`Destination directory ${destinationPath} is locked and could not be cleaned.`);
    }
  }

  static async cloneOrPull(publicUrl: string, destinationPath: string, token?: string): Promise<GitRepositoryMetadata> {
    const startTime = Date.now();
    const gitRes = this.resolveGitBinary();

    // Clean URL
    const cleanPublicUrl = publicUrl.trim();
    const safePublicUrl = this.sanitizeUrl(cleanPublicUrl);

    let lastError: Error | null = null;
    let successfulUrlUsed = cleanPublicUrl;

    // Define clone attempts
    const attempts: { name: string; url: string }[] = [
      { name: 'Attempt 1/3 (Public URL)', url: cleanPublicUrl },
      { name: 'Attempt 2/3 (Public Retry)', url: cleanPublicUrl },
    ];

    if (token && token.trim().length > 0) {
      const cleanToken = token.trim();
      const authUrl = cleanPublicUrl.includes('@')
        ? cleanPublicUrl
        : cleanPublicUrl.replace('https://', `https://x-access-token:${cleanToken}@`);
      attempts.push({ name: 'Attempt 3/3 (Authenticated Token Fallback)', url: authUrl });
    }

    let cloneSuccess = false;

    for (let i = 0; i < attempts.length; i++) {
      const attempt = attempts[i];
      logger.info(`[GitImporter] ${attempt.name} initiating for ${safePublicUrl}...`);

      this.prepareDestination(destinationPath);

      try {
        const gitOptions: Partial<any> = {
          baseDir: path.dirname(destinationPath),
          binary: gitRes.binaryPath,
        };

        const git: SimpleGit = simpleGit(gitOptions);
        await git.clone(attempt.url, destinationPath, ['-c', 'core.longpaths=true', '--depth', '50']);

        // Verify clone output directory
        if (!fs.existsSync(destinationPath) || !fs.existsSync(path.join(destinationPath, '.git'))) {
          throw new Error(`Clone verification failed: .git directory not created in ${destinationPath}`);
        }

        const entries = fs.readdirSync(destinationPath);
        if (entries.length === 0) {
          throw new Error(`Clone verification failed: destination ${destinationPath} is empty`);
        }

        cloneSuccess = true;
        successfulUrlUsed = attempt.url;
        logger.info(`[GitImporter] ${attempt.name} SUCCEEDED! Verified repository files in ${destinationPath}`);
        break;
      } catch (err: any) {
        const rawErrStr = err?.message || String(err);
        const safeErrStr = this.sanitizeUrl(rawErrStr);
        lastError = new Error(safeErrStr);
        logger.warn(`[GitImporter] ${attempt.name} FAILED: ${safeErrStr}`);

        if (i < attempts.length - 1) {
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }

    if (!cloneSuccess) {
      throw lastError || new Error(`Git clone failed for ${safePublicUrl} after ${attempts.length} attempts.`);
    }

    // Extract Git commit metadata from cloned repository
    let logEntries: readonly DefaultLogFields[] = [];
    let totalCommits = 1;
    let latestHash = 'head';
    let latestMessage = 'Initial commit';
    let currentBranch = 'main';

    try {
      const gitRepo: SimpleGit = simpleGit({
        baseDir: destinationPath,
        binary: gitRes.binaryPath,
      });

      const logResult = await gitRepo.log({ maxCount: 20 }).catch(() => null);
      if (logResult) {
        logEntries = logResult.all;
        totalCommits = logResult.total || logEntries.length || 1;
        if (logResult.latest) {
          latestHash = logResult.latest.hash;
          latestMessage = logResult.latest.message;
        }
      }

      const branchSummary = await gitRepo.branch().catch(() => null);
      if (branchSummary?.current) {
        currentBranch = branchSummary.current;
      }
    } catch {
      // Non-critical metadata fallback
    }

    const cloneTimeMs = Date.now() - startTime;
    logger.info(`[GitImporter] Repository intake complete in ${cloneTimeMs}ms. Default Branch: ${currentBranch}`);

    const recentCommits: GitCommitItem[] = logEntries.map((c) => ({
      hash: c.hash ? c.hash.substring(0, 7) : 'head',
      message: c.message || 'Update repository',
      author: c.author_name || c.author_email || 'Contributor',
      date: c.date ? new Date(c.date).toISOString() : new Date().toISOString(),
    }));

    return {
      repoPath: destinationPath,
      defaultBranch: currentBranch,
      totalCommits,
      latestCommitHash: latestHash,
      latestCommitMessage: latestMessage,
      recentCommits,
      cloneTimeMs,
    };
  }
}
