import simpleGit, { SimpleGit } from 'simple-git';
import fs from 'fs';
import path from 'path';
import { logger } from '../../utils/logger.js';

export interface GitRepositoryMetadata {
  repoPath: string;
  defaultBranch: string;
  totalCommits: number;
  latestCommitHash: string;
  latestCommitMessage: string;
}

export class GitImporter {
  static async cloneOrPull(repoUrl: string, destinationPath: string): Promise<GitRepositoryMetadata> {
    if (!fs.existsSync(destinationPath)) {
      fs.mkdirSync(destinationPath, { recursive: true });
    }

    const git: SimpleGit = simpleGit(destinationPath);
    const isRepo = await git.checkIsRepo();

    if (!isRepo) {
      logger.info(`Cloning repository from ${repoUrl} to ${destinationPath}...`);
      await simpleGit().clone(repoUrl, destinationPath, ['--depth', '100']);
    } else {
      logger.info(`Pulling latest changes for ${destinationPath}...`);
      await git.pull();
    }

    const log = await git.log({ maxCount: 1 });
    const branchSummary = await git.branch();

    return {
      repoPath: destinationPath,
      defaultBranch: branchSummary.current || 'main',
      totalCommits: log.total || 1,
      latestCommitHash: log.latest?.hash || 'head',
      latestCommitMessage: log.latest?.message || 'Initial commit',
    };
  }
}
