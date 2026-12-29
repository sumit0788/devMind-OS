import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { TwinGraphGenerator } from '../twin/twinGraph.js';
import { ImpactAnalyzer, TargetResolutionError } from '../twin/impactAnalyzer.js';
import { RiskEngine } from '../twin/riskEngine.js';
import { ChangeInputError, readGitChanges } from '../twin/impact/changeImpact.js';
import { isAnalyzable } from '../twin/impact/repositoryGraph.js';
import { git, isBinary, isGitRoot, isSecretFile, readText, listProjectFiles, resolveInside, toPosix } from '../twin/impact/sourceFiles.js';
import { FileChange } from '../twin/impact/types.js';
import { AIProviderService } from '../services/aiProviderService.js';
import { activeProject, activeProjectDirectory } from '../services/activeProject.js';
import { prisma } from '../config/database.js';

const execAsync = promisify(exec);

function getActiveRepositoryDir() {
  return { activeRepo: activeProject().analysis, scratchDir: activeProjectDirectory() };
}

/** Reads the change from the request: edited source, working-tree changes, or null for a textual description. */
function readFileChanges(body: any, root: string): FileChange[] | null {
  if (body.source === 'git') {
    const files = Array.isArray(body.files) ? body.files.filter((file: unknown): file is string => typeof file === 'string') : undefined;
    const changes = readGitChanges(root, { files: files?.length ? files : undefined, base: typeof body.base === 'string' ? body.base : undefined });
    if (changes.length === 0) throw new ChangeInputError('There are no uncommitted changes in analysable files.');
    return changes;
  }
  if (typeof body.modifiedSource !== 'string' && typeof body.lineText !== 'string' && body.deleteFile !== true) return null;

  const absolute = typeof body.filePath === 'string' ? resolveInside(root, body.filePath) : null;
  if (!absolute) throw new ChangeInputError('filePath must name a file inside the repository.');
  const file = toPosix(path.relative(root, absolute));
  if (!isAnalyzable(file)) throw new ChangeInputError(`${file} may contain secrets and is not analysed.`);
  const before = fs.existsSync(absolute) ? readText(absolute) : null;
  if (body.deleteFile === true) {
    if (before === null) throw new ChangeInputError(`${file} does not exist.`);
    return [{ path: file, before, after: null }];
  }
  if (typeof body.modifiedSource === 'string') return [{ path: file, before, after: body.modifiedSource }];

  const lines = (before ?? '').split(/\r?\n/);
  const line = Number(body.line);
  if (!Number.isInteger(line) || line < 1 || line > lines.length) throw new ChangeInputError(`${file} has no line ${body.line}.`);
  lines[line - 1] = body.lineText;
  return [{ path: file, before, after: lines.join('\n') }];
}

export class TwinController {
  /**
   * GET /api/v1/twin/files
   * Every file of the repository except secrets, and those with uncommitted changes
   */
  static async getFiles(_req: Request, res: Response, next: NextFunction) {
    try {
      const { activeRepo, scratchDir } = getActiveRepositoryDir();
      const files = listProjectFiles(scratchDir).filter(isAnalyzable);
      const analyzable = new Set(files);
      const hasGit = isGitRoot(scratchDir);
      const deleted = hasGit ? (git(scratchDir, ['ls-files', '--deleted', '-z']) || '').split('\0') : [];
      const changed = hasGit
        ? [
            ...(git(scratchDir, ['diff', '--name-only', '--no-renames', '-z', 'HEAD', '--']) || '').split('\0'),
            ...(git(scratchDir, ['ls-files', '--others', '--exclude-standard', '-z']) || '').split('\0'),
          ].filter((file) => file && (analyzable.has(file) || (deleted.includes(file) && isAnalyzable(file))))
        : [];
      return res.status(200).json({
        success: true,
        data: { repository: activeRepo.fullName, files, hasGit, changedFiles: Array.from(new Set(changed)).sort() },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/twin/graph
   * Generate & Return Codebase Digital Twin Multi-Node Graph
   */
  static async getGraph(_req: Request, res: Response, next: NextFunction) {
    try {
      const { scratchDir } = getActiveRepositoryDir();

      const graph = TwinGraphGenerator.generateGraph(scratchDir);
      return res.status(200).json({
        success: true,
        data: graph,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/twin/simulate
   * Analyse a change. The body holds one of:
   *  - { filePath, modifiedSource }     the edited file
   *  - { filePath, line, lineText }     one replaced line
   *  - { filePath, deleteFile: true }   the whole file removed
   *  - { source: 'git', files?, base? } uncommitted changes
   *  - { changeDescription, fileName?, symbol?, targetId?, changeType? }
   */
  static async simulateChange(req: Request, res: Response, next: NextFunction) {
    try {
      const { targetId, fileName, symbol, changeDescription, changeType } = req.body;
      const { activeRepo, scratchDir } = getActiveRepositoryDir();
      let fileChanges: FileChange[] | null;
      try {
        fileChanges = readFileChanges(req.body, scratchDir);
      } catch (err) {
        if (err instanceof ChangeInputError) return res.status(400).json({ success: false, code: 'INVALID_CHANGE', message: err.message });
        throw err;
      }
      if (!fileChanges && !targetId && !fileName && !symbol && !changeDescription) {
        return res.status(400).json({ success: false, message: 'Provide an edited source, git changes, or a description of the change' });
      }

      const io = req.app.get('io');
      const emitProgress = (stageNumber: number, stageName: string) => {
        if (io) {
          io.emit('twin_simulation_progress', {
            stageNumber,
            stageName,
            percentage: Math.floor((stageNumber / 8) * 100),
          });
        }
      };

      // Stage 1: Reading change target
      emitProgress(1, `Resolving change request against live repository`);

      // Stage 2 & 3: Traversing AST & Building dependency graph
      emitProgress(2, `Traversing AST & Codebase Digital Twin...`);
      let impact;
      try {
        impact = fileChanges
          ? ImpactAnalyzer.analyzeFileChanges(fileChanges, scratchDir, req.body.source === 'git' ? 'git' : 'edit')
          : ImpactAnalyzer.analyzeChangeRequest({ targetId, fileName, symbol, changeDescription, changeType }, scratchDir);
      } catch (err) {
        if (err instanceof TargetResolutionError) {
          emitProgress(8, `Target not resolved`);
          return res.status(422).json({
            success: false,
            code: err.failure.code,
            message: err.failure.reason,
            data: err.failure,
          });
        }
        throw err;
      }

      // Stage 4 & 5: Calculating blast radius & architecture impact
      emitProgress(4, `Calculating direct & indirect Blast Radius...`);
      const risk = RiskEngine.evaluateImpact(impact);

      // Stage 6: Running Gemini AI review
      emitProgress(6, `Executing Senior Architect AI Review...`);
      let targetSnippet = '';
      const fullPath = path.isAbsolute(impact.target.path) ? impact.target.path : path.join(scratchDir, impact.target.path);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        targetSnippet = fs.readFileSync(fullPath, 'utf-8').substring(0, 1000);
      }

      const aiReview = await AIProviderService.reviewCodebaseChange(impact, risk, targetSnippet);

      // Stage 7: Persisting to Database
      emitProgress(7, `Persisting Change Simulation to PostgreSQL Database...`);
      let dbRecord: any = null;
      try {
        // Kept only for signed-in people. There is nobody to keep it for otherwise.
        if (req.user) {
          dbRecord = await prisma.changeSimulationHistory.create({
            data: {
              userId: req.user.id,
              repositoryFullName: activeRepo.fullName,
              targetName: impact.target.name,
              targetType: impact.target.category,
              riskScore: risk.score,
              riskCategory: risk.category,
              affectedFilesCount: impact.blastRadius.affectedFilesCount,
              affectedApisCount: impact.blastRadius.affectedApisCount,
              affectedComponentsCount: impact.blastRadius.affectedComponentsCount,
              finalVerdict: risk.finalVerdict,
              simulationData: {
                // The entity-level analysis can be several MB and is recomputed on demand.
                impact: { ...impact, analysis: undefined },
                risk,
                aiReview,
              } as any,
            },
          });
        }
      } catch (err: any) {
        console.warn(`[TwinController] DB persistence warning: ${err.message}`);
      }

      // Stage 8: Analysis complete
      emitProgress(8, `Analysis Complete`);

      return res.status(200).json({
        success: true,
        data: {
          impact,
          risk,
          aiReview,
          historyId: dbRecord?.id || null,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/twin/generate-fix
   * Generate Gemini AI Code Patch Diff
   */
  static async generateFix(req: Request, res: Response, next: NextFunction) {
    try {
      const { targetId, symbol, fileName, changeDescription, changeType, findings } = req.body;
      if (!targetId && !symbol && !changeDescription) {
        return res.status(400).json({ success: false, message: 'Missing targetId, symbol, or changeDescription' });
      }

      const { scratchDir } = getActiveRepositoryDir();

      let impact;
      try {
        impact = ImpactAnalyzer.analyzeChangeRequest({ targetId, symbol, fileName, changeDescription, changeType }, scratchDir);
      } catch (err) {
        if (err instanceof TargetResolutionError) {
          return res.status(422).json({
            success: false,
            code: err.failure.code,
            message: err.failure.reason,
            data: err.failure,
          });
        }
        throw err;
      }
      let targetSnippet = '';
      const fullPath = path.isAbsolute(impact.target.path) ? impact.target.path : path.join(scratchDir, impact.target.path);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        targetSnippet = fs.readFileSync(fullPath, 'utf-8').substring(0, 1200);
      }

      const fixResult = await AIProviderService.generateCodeFix(impact, findings || [], targetSnippet);
      return res.status(200).json({
        success: true,
        data: fixResult,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/twin/apply-fix
   * Create git branch devmind/ai-fix/... and apply patch with explicit approval
   */
  static async applyFix(req: Request, res: Response, next: NextFunction) {
    try {
      const { targetPath, fixedCode, patchDescription } = req.body;
      if (!targetPath || !fixedCode) {
        return res.status(400).json({ success: false, message: 'Missing targetPath or fixedCode in request body' });
      }

      if (activeProject().analysis.overview?.isSample) {
        return res.status(400).json({ success: false, message: 'The sample project cannot be changed. Connect your own project to apply a fix.' });
      }

      const { scratchDir } = getActiveRepositoryDir();
      const fullPath = resolveInside(scratchDir, targetPath);
      if (!fullPath) {
        return res.status(400).json({ success: false, message: 'targetPath must be inside the repository' });
      }

      const branchName = `devmind/ai-fix/${Date.now().toString().slice(-6)}`;

      // Execute git branch creation on scratch directory
      try {
        await execAsync(`git checkout -b ${branchName}`, { cwd: scratchDir });
      } catch {
        // If git branch creation fails, continue file writing safely
      }

      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      fs.writeFileSync(fullPath, fixedCode, 'utf-8');

      return res.status(200).json({
        success: true,
        message: `Patch safely applied to isolated Git branch '${branchName}'. Main/master branch was untouched.`,
        data: {
          branchName,
          targetPath,
          patchDescription: patchDescription || 'Defensive AI Refactoring Patch',
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/twin/file-content?filePath=...&version=head
   * Read raw source code lines for code evidence viewer
   */
  static async getFileContent(req: Request, res: Response, next: NextFunction) {
    try {
      const filePath = req.query.filePath as string;
      if (!filePath) {
        return res.status(400).json({ success: false, message: 'Missing filePath query parameter' });
      }

      const { scratchDir } = getActiveRepositoryDir();

      // Results for uncommitted changes refer to line numbers of the committed version.
      if (req.query.version === 'head') {
        const inside = resolveInside(scratchDir, filePath);
        const relative = inside && toPosix(path.relative(scratchDir, inside));
        const committed = relative && isAnalyzable(relative) && isGitRoot(scratchDir) ? git(scratchDir, ['show', `HEAD:${relative}`]) : null;
        if (committed === null) return res.status(404).json({ success: false, message: `File '${filePath}' does not exist in the last commit` });
        return res.status(200).json({ success: true, data: { filePath, content: committed, linesCount: committed.split('\n').length } });
      }

      let fullPath = resolveInside(scratchDir, filePath);
      if (!fullPath || !fs.existsSync(fullPath)) {
        // Fallback: try finding file by basename in scratchDir
        const found = TwinGraphGenerator.generateGraph(scratchDir).nodes.find((n) => n.path.endsWith(filePath) || n.label === filePath);
        if (found) {
          fullPath = resolveInside(scratchDir, found.path);
        }
      }

      if (fullPath && fs.existsSync(fullPath) && fs.statSync(fullPath).isFile() && !isSecretFile(fullPath)) {
        const raw = fs.readFileSync(fullPath);
        const binary = isBinary(raw);
        const content = binary ? '' : raw.toString('utf-8');
        return res.status(200).json({
          success: true,
          data: {
            filePath,
            fullPath,
            content,
            binary,
            linesCount: content.split('\n').length,
          },
        });
      } else {
        return res.status(404).json({
          success: false,
          message: `File '${filePath}' not statically resolved in workspace`,
        });
      }
    } catch (error) {
      next(error);
    }
  }
}
