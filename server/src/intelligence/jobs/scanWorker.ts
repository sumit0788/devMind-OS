import { Worker, Job } from 'bullmq';
import { redis } from '../../config/redis.js';
import { GitImporter } from '../git/gitImporter.js';
import { RepoScanner } from '../scanner/repoScanner.js';
import { ProjectDetector } from '../detector/projectDetector.js';
import { DependencyAnalyzer } from '../detector/dependencyAnalyzer.js';
import { AstParser, FileAstResult } from '../ast/astParser.js';
import { ArchClassifier } from '../architecture/archClassifier.js';
import { prisma } from '../../config/database.js';
import { logger } from '../../utils/logger.js';
import path from 'path';

export interface ScanJobData {
  repositoryId: string;
  repoUrl: string;
  destinationPath: string;
}

export const startScanWorker = (ioInstance?: any) => {
  const worker = new Worker(
    'repo-scan-queue',
    async (job: Job<ScanJobData>) => {
      const { repositoryId, repoUrl, destinationPath } = job.data;
      logger.info(`Starting BullMQ Repository Scan Job for Repo ID ${repositoryId}...`);

      const notifyProgress = (percentage: number, stage: string) => {
        job.updateProgress(percentage);
        if (ioInstance) {
          ioInstance.to(`repository_${repositoryId}`).emit('repo_scan_progress', {
            repositoryId,
            percentage,
            stage,
          });
        }
      };

      // Stage 1: Git Intake (20%)
      notifyProgress(10, 'Cloning repository metadata...');
      const gitMeta = await GitImporter.cloneOrPull(repoUrl, destinationPath);
      notifyProgress(25, 'Git repository intake complete.');

      // Stage 2: Directory Scanning (45%)
      notifyProgress(30, 'Scanning directory tree & filtering ignored paths...');
      const scanResult = RepoScanner.scanDirectory(destinationPath);
      notifyProgress(45, `Scanned ${scanResult.totalFiles} files across ${scanResult.totalFolders} folders.`);

      // Stage 3: Project & Language Detection (60%)
      notifyProgress(50, 'Detecting frameworks & programming languages...');
      const detection = ProjectDetector.detect(destinationPath, scanResult.files);

      // Stage 4: Dependency Manifest Analysis (75%)
      notifyProgress(65, 'Parsing package dependency manifests...');
      const dependencies = DependencyAnalyzer.analyze(destinationPath);

      // Stage 5: AST Code Parsing (85%)
      notifyProgress(75, 'Parsing JavaScript / TypeScript AST code symbols...');
      const astResults: FileAstResult[] = [];
      for (const file of scanResult.files.slice(0, 50)) {
        if (['.ts', '.tsx', '.js', '.jsx'].includes(file.extension)) {
          const ast = AstParser.parseFile(file.absolutePath);
          astResults.push(ast);
        }
      }

      // Stage 6: Architecture Component Classification (95%)
      notifyProgress(90, 'Classifying architecture components & routes...');
      const architecture = ArchClassifier.classify(scanResult.files);

      // Stage 7: Persist Metadata to Database (100%)
      notifyProgress(95, 'Saving parsed telemetry to PostgreSQL database...');
      await prisma.repository.update({
        where: { id: repositoryId },
        data: {
          branch: gitMeta.defaultBranch,
          loc: scanResult.totalLOC,
          isConnected: true,
        },
      });

      notifyProgress(100, 'Repository Intelligence Scan Completed.');

      const finalResult = {
        gitMeta,
        scanResult: {
          totalFiles: scanResult.totalFiles,
          totalFolders: scanResult.totalFolders,
          totalLOC: scanResult.totalLOC,
          largestFiles: scanResult.largestFiles,
        },
        detection,
        dependencies,
        astResultsCount: astResults.length,
        architectureSummary: architecture.summary,
      };

      if (ioInstance) {
        ioInstance.to(`repository_${repositoryId}`).emit('repo_scan_complete', {
          repositoryId,
          result: finalResult,
        });
      }

      return finalResult;
    },
    { connection: redis as any }
  );

  worker.on('completed', (job) => {
    logger.info(`Repository Scan Job ${job.id} completed successfully.`);
  });

  worker.on('failed', (job, err) => {
    logger.error(`Repository Scan Job ${job?.id} failed:`, err);
  });

  return worker;
};
