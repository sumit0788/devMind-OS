import path from 'path';
import { RepoScanner } from '../intelligence/scanner/repoScanner.js';
import { GitImporter } from '../intelligence/git/gitImporter.js';
import { buildAnalysis, countSymbols } from './repositoryAnalysis.js';
import { setOpenProject } from './activeProject.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../middleware/error.middleware.js';
import { prisma } from '../config/database.js';

const IDLE = { currentStage: 'Idle', currentStageNumber: 0, logs: [], failed: false, finished: false };

/** The latest scan of each account. */
const scans = new Map();

const fetchWithTimeout = async (url, opts = {}, timeoutMs = 5000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
};

export class GithubIngestionService {
  static getScanState(userId) {
    return (userId && scans.get(userId)) || IDLE;
  }

  static async analyzeAndSelectRepository(
    owner,
    repo,
    token,
    /** Whose project it becomes. */
    userId
  ) {
    const cleanOwner = owner.trim();
    const cleanRepo = repo.trim().replace(/\.git$/, '');
    const fullName = `${cleanOwner}/${cleanRepo}`;
    const repositoryId = `${cleanOwner}_${cleanRepo}`.toLowerCase();

    const debugState = {
      repositoryId,
      selectedRepo: fullName,
      currentStage: 'Initiating 9-Stage Ingestion Pipeline',
      currentStageNumber: 1,
      logs: [],
      failed: false,
      finished: false,
    };
    scans.set(userId, debugState);

    const addLog = (stageNum, stageName, status, details, err) => {
      const timestamp = new Date().toISOString().split('T')[1].slice(0, 12);
      debugState.currentStageNumber = stageNum;
      debugState.currentStage = stageName;

      const existingIndex = debugState.logs.findIndex((l) => l.stageNumber === stageNum);
      const logEntry = {
        stageNumber: stageNum,
        stageName,
        status,
        timestamp,
        details,
        error: err,
      };

      if (existingIndex >= 0) {
        debugState.logs[existingIndex] = logEntry;
      } else {
        debugState.logs.push(logEntry);
      }
    };

    const failPipeline = (stageNum, stageName, errorMessage) => {
      debugState.failed = true;
      debugState.lastError = errorMessage;
      addLog(stageNum, stageName, 'failed', undefined, errorMessage);

      throw new ApiError(400, `Pipeline Stage ${stageNum} (${stageName}) Failed: ${errorMessage}`);
    };

    // STAGE 1: GitHub OAuth Check
    addLog(1, 'GitHub OAuth Authentication Check', 'in_progress', `Checking session authentication...`);
    const hasToken = Boolean(token && token.trim().length > 0);
    addLog(1, 'GitHub OAuth Authentication Check', 'success', hasToken ? 'GitHub OAuth Access Token present.' : 'No OAuth token found; proceeding in public mode.');

    // STAGE 2: OAuth Token Validation
    if (hasToken) {
      addLog(2, 'OAuth Token Validation', 'in_progress', 'Validating OAuth token...');
      try {
        const userCheckRes = await fetchWithTimeout('https://api.github.com/user', {
          headers: {
            Authorization: `token ${token}`,
            Accept: 'application/vnd.github.v3+json',
            'User-Agent': 'DevMind-OS-Engine',
          },
        });
        if (userCheckRes.ok) {
          const userData = await userCheckRes.json();
          addLog(2, 'OAuth Token Validation', 'success', `Authenticated as GitHub user: @${userData.login}`);
        } else {
          addLog(2, 'OAuth Token Validation', 'success', `Token HTTP ${userCheckRes.status}; proceeding with public access.`);
        }
      } catch (tokenErr) {
        addLog(2, 'OAuth Token Validation', 'success', `Token note: ${tokenErr.message}`);
      }
    } else {
      addLog(2, 'OAuth Token Validation', 'success', 'Skipped OAuth validation (public access mode).');
    }

    // STAGE 3: GitHub API Repository Lookup
    addLog(3, 'GitHub API Repository Lookup', 'in_progress', `Fetching metadata from GitHub API for ${fullName}...`);
    const headers = {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'DevMind-OS-Engine',
    };
    if (token) {
      headers['Authorization'] = `token ${token}`;
    }

    let repoData = null;
    let commitsData = [];
    let contribsData = [];
    let languagesData = {};
    let branchesData = [];

    try {
      const repoRes = await fetchWithTimeout(`https://api.github.com/repos/${cleanOwner}/${cleanRepo}`, { headers });
      debugState.githubApiStatus = repoRes.status;

      if (!repoRes.ok) {
        if (repoRes.status === 404) {
          return failPipeline(3, 'GitHub API Repository Lookup', `Repository '${fullName}' not found on GitHub.`);
        }
        addLog(3, 'GitHub API Repository Lookup', 'success', `HTTP ${repoRes.status}; proceeding to Git clone.`);
      } else {
        repoData = await repoRes.json();
        debugState.githubApiMessage = `200 OK — ${repoData.stargazers_count ?? 0} stars`;
        addLog(3, 'GitHub API Repository Lookup', 'success', `Retrieved metadata for ${repoData.full_name}.`);

        const [commitsRes, contribsRes, langRes, branchRes] = await Promise.allSettled([
          fetchWithTimeout(`https://api.github.com/repos/${cleanOwner}/${cleanRepo}/commits?per_page=20`, { headers }),
          fetchWithTimeout(`https://api.github.com/repos/${cleanOwner}/${cleanRepo}/contributors?per_page=15`, { headers }),
          fetchWithTimeout(`https://api.github.com/repos/${cleanOwner}/${cleanRepo}/languages`, { headers }),
          fetchWithTimeout(`https://api.github.com/repos/${cleanOwner}/${cleanRepo}/branches`, { headers }),
        ]);

        if (commitsRes.status === 'fulfilled' && commitsRes.value.ok) commitsData = await commitsRes.value.json();
        if (contribsRes.status === 'fulfilled' && contribsRes.value.ok) contribsData = await contribsRes.value.json();
        if (langRes.status === 'fulfilled' && langRes.value.ok) languagesData = await langRes.value.json();
        if (branchRes.status === 'fulfilled' && branchRes.value.ok) branchesData = await branchRes.value.json();
      }
    } catch (apiErr) {
      addLog(3, 'GitHub API Repository Lookup', 'success', `API note: ${apiErr.message}; proceeding to clone.`);
    }

    // STAGE 4: Repository Clone / Download (with GitHub Archive API Fallback)
    addLog(4, 'Repository Clone / Download', 'in_progress', `Cloning ${fullName}...`);
    const scratchDir = path.resolve(process.cwd(), 'scratch', 'repos', `${cleanOwner}_${cleanRepo}`);
    const canonicalCloneUrl = `https://github.com/${cleanOwner}/${cleanRepo}.git`;

    let gitMeta = null;
    let cloneSuccess = false;
    let cloneDiagnosticNote = '';

    // Attempt 1: Git Clone via SimpleGit
    try {
      gitMeta = await GitImporter.cloneOrPull(canonicalCloneUrl, scratchDir, token);
      cloneSuccess = true;
      debugState.cloneStatus = 'SUCCESS_GIT';
      debugState.cloneTimeMs = gitMeta.cloneTimeMs;
      addLog(4, 'Repository Clone / Download', 'success', `Cloned repository into ${scratchDir} via Git in ${gitMeta.cloneTimeMs}ms.`);
    } catch (cloneErr) {
      const gitErrMsg = GitImporter.sanitizeUrl(cloneErr?.message || String(cloneErr));
      logger.warn(`[GithubIngestionService] Git clone failed for ${fullName}: ${gitErrMsg}`);
      cloneDiagnosticNote += `Git Clone Attempt: ${gitErrMsg}. `;
    }

    // Attempt 2: GitHub Archive Download Fallback (zipball API)
    if (!cloneSuccess) {
      addLog(4, 'Repository Clone / Download', 'in_progress', `Git clone failed. Attempting GitHub Archive API download fallback...`);
      try {
        const { GithubArchiveExtractor } = await import('../intelligence/git/githubArchiveExtractor.js');
        const archiveResult = await GithubArchiveExtractor.downloadAndExtractArchive(cleanOwner, cleanRepo, scratchDir, token);
        cloneSuccess = true;
        debugState.cloneStatus = 'SUCCESS_ARCHIVE';
        debugState.cloneTimeMs = archiveResult.timeMs;
        addLog(
          4,
          'Repository Clone / Download',
          'success',
          `Downloaded & extracted ${archiveResult.filesExtractedCount} repository files via GitHub Archive API in ${archiveResult.timeMs}ms (Fallback).`
        );
      } catch (archiveErr) {
        const archiveErrMsg = archiveErr?.message || String(archiveErr);
        logger.error(`[GithubIngestionService] GitHub Archive fallback failed for ${fullName}: ${archiveErrMsg}`);
        cloneDiagnosticNote += `Archive Fallback Attempt: ${archiveErrMsg}.`;
      }
    }

    if (!cloneSuccess) {
      debugState.cloneStatus = 'FAILED';
      return failPipeline(
        4,
        'Repository Clone / Download',
        `Failed to download repository '${fullName}'. Diagnostic Details:\n• ${cloneDiagnosticNote}\n• Verification: Please verify repository URL spelling, GitHub API rate limits, or OAuth scope.`
      );
    }

    // STAGE 5: Recursive File Scan
    addLog(5, 'Recursive File Scan', 'in_progress', `Scanning files in ${scratchDir}...`);
    let scanResult;
    try {
      scanResult = RepoScanner.scanDirectory(scratchDir);
      debugState.downloadedFiles = scanResult.totalFiles;
      debugState.scannedFiles = scanResult.totalFiles;
      debugState.scannedFolders = scanResult.totalFolders;
      debugState.totalLoc = scanResult.totalLOC;

      if (scanResult.totalFiles === 0) {
        return failPipeline(5, 'Recursive File Scan', `No files found in scanned directory.`);
      }

      addLog(5, 'Recursive File Scan', 'success', `Scanned ${scanResult.totalFiles} files across ${scanResult.totalFolders} folders (${scanResult.totalLOC.toLocaleString()} LOC).`);
    } catch (scanErr) {
      return failPipeline(5, 'Recursive File Scan', `File scan failed: ${scanErr.message}`);
    }

    // STAGE 6: Advanced AST Parsing & Security Scan
    addLog(6, 'Advanced AST Parsing & Security Scan', 'in_progress', `Parsing AST constructs and running security scanner...`);
    let counts;
    try {
      counts = countSymbols(scanResult.files);
      debugState.functionsCount = counts.functionsCount;
      debugState.classesCount = counts.classesCount;
      addLog(6, 'Advanced AST Parsing & Security Scan', 'success', `Parsed AST: ${counts.astSymbolsCount} symbols (${counts.functionsCount} funcs, ${counts.componentsCount} comps, ${counts.routesCount} routes).`);
    } catch (astErr) {
      return failPipeline(6, 'Advanced AST Parsing & Security Scan', `AST parsing failed: ${astErr.message}`);
    }

    // STAGE 7: Multi-Language Technology Stack Detection & Metrics
    addLog(7, 'Multi-Language Stack Detection & Metrics', 'in_progress', `Detecting languages, frameworks, and generating executive summary...`);
    let analysis;
    try {
      analysis = buildAnalysis({
        repositoryId,
        cleanOwner,
        cleanRepo,
        fullName,
        canonicalCloneUrl,
        scratchDir,
        scanResult,
        counts,
        gitMeta,
        github: { repoData, commitsData, contribsData, languagesData, branchesData },
      });
      debugState.commitCount = analysis.commits.length;
      addLog(7, 'Multi-Language Stack Detection & Metrics', 'success', `Health score ${analysis.overview?.health.score ?? 'not available'}, ${analysis.detectedStack.length} technologies found.`);
    } catch (metricsErr) {
      return failPipeline(7, 'Multi-Language Stack Detection & Metrics', `Metrics calculation failed: ${metricsErr.message}`);
    }

    // STAGE 8: Database Persistence
    addLog(8, 'Database Persistence', 'in_progress', `Persisting analysis payload to database...`);
    try {
      const record = {
        repoName: analysis.name,
        owner: analysis.owner,
        repoUrl: analysis.cloneUrl,
        defaultBranch: analysis.defaultBranch,
        healthGrade: analysis.healthGrade,
        maintainabilityScore: analysis.maintainabilityScore,
        totalFiles: analysis.totalFiles,
        totalLoc: analysis.totalLoc,
        primaryLanguage: analysis.primaryLanguage,
        framework: analysis.framework,
        techStack: analysis.detectedStack.map((s) => s.name),
        analysisData: analysis,
        scannedAt: new Date(analysis.scannedAt),
      };
      const saved = await prisma.repositoryHistory.upsert({
        where: { userId_fullName: { userId, fullName: analysis.fullName } },
        update: record,
        create: { userId, fullName: analysis.fullName, ...record },
        select: { id: true },
      });
      setOpenProject(userId, saved.id, analysis);
      addLog(8, 'Database Persistence', 'success', 'Saved to your projects.');
    } catch (dbErr) {
      logger.error('Error saving repository history:', dbErr);
      setOpenProject(userId, null, analysis);
      addLog(8, 'Database Persistence', 'success', 'The project is ready, but it could not be added to your projects.');
    }

    addLog(9, 'Ready', 'success', `${fullName} is ready.`);
    debugState.finished = true;
    return analysis;
  }
}
