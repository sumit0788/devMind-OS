import { AsyncLocalStorage } from 'async_hooks';
import fs from 'fs';
import path from 'path';
import { prisma } from '../config/database.js';
import { ApiError } from '../middleware/error.middleware.js';
import { RepoScanner } from '../intelligence/scanner/repoScanner.js';
import { SAMPLE_FILES, SAMPLE_NAME, sampleHistory } from '../overview/sampleProject.js';
import { logger } from '../utils/logger.js';
import { buildAnalysis, countSymbols } from './repositoryAnalysis.js';

/**
 * Which project a request is about. Every account has its own open project; people without a project, and people who
 * are not signed in, get the sample.
 */

const SAMPLE_DIRECTORY = path.resolve(process.cwd(), 'scratch', 'sample-project');
const SELECTION_FILE = path.resolve(process.cwd(), 'scratch', 'open_projects.json');
/** An analysis can be several MB, so only the most recently used ones stay in memory. */
const MAX_CACHED = 20;

const currentRequest = new AsyncLocalStorage();
const openProjects = new Map();
let sample;

export function getSampleProject() {
  if (sample && fs.existsSync(SAMPLE_DIRECTORY)) return sample;

  fs.rmSync(SAMPLE_DIRECTORY, { recursive: true, force: true });
  for (const [file, text] of Object.entries(SAMPLE_FILES)) {
    const target = path.join(SAMPLE_DIRECTORY, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text, 'utf-8');
  }
  const history = sampleHistory();
  const scanResult = RepoScanner.scanDirectory(SAMPLE_DIRECTORY);
  const analysis = buildAnalysis({
    repositoryId: SAMPLE_NAME,
    cleanOwner: 'sample',
    cleanRepo: SAMPLE_NAME,
    fullName: SAMPLE_NAME,
    canonicalCloneUrl: '',
    scratchDir: SAMPLE_DIRECTORY,
    scanResult,
    counts: countSymbols(scanResult.files),
    gitMeta: {
      defaultBranch: 'main',
      totalCommits: history.commits.length,
      latestCommitHash: history.commits[0].hash,
      latestCommitMessage: history.commits[0].message,
      recentCommits: history.commits,
    },
    github: { commitsData: [], contribsData: [], languagesData: {}, branchesData: [] },
    sampleHistory: history,
  });
  sample = { historyId: null, analysis };
  return sample;
}

/** userId -> id of the project opened last. Without it, the project scanned last is opened. */
function readSelections() {
  try {
    return JSON.parse(fs.readFileSync(SELECTION_FILE, 'utf-8'));
  } catch {
    return {};
  }
}

function remember(userId, historyId) {
  try {
    fs.mkdirSync(path.dirname(SELECTION_FILE), { recursive: true });
    fs.writeFileSync(SELECTION_FILE, JSON.stringify({ ...readSelections(), [userId]: historyId }), 'utf-8');
  } catch (err) {
    logger.warn(`[ActiveProject] Could not remember the open project: ${err.message}`);
  }
}

function cache(userId, project) {
  openProjects.delete(userId);
  openProjects.set(userId, project);
  if (openProjects.size > MAX_CACHED) openProjects.delete(openProjects.keys().next().value);
}

export function setOpenProject(userId, historyId, analysis) {
  cache(userId, { historyId, analysis });
  if (historyId) remember(userId, historyId);
}

/** Call after a project is deleted: the account falls back to its next project, or to the sample. */
export function forgetOpenProject(userId, historyId) {
  if (openProjects.get(userId)?.historyId === historyId) openProjects.delete(userId);
}

export async function openProjectOf(userId) {
  if (!userId) return getSampleProject();

  const cached = openProjects.get(userId);
  if (cached) {
    cache(userId, cached);
    return cached;
  }
  const selected = readSelections()[userId];
  const row =
    (selected && (await prisma.repositoryHistory.findFirst({ where: { id: selected, userId } }))) ||
    (await prisma.repositoryHistory.findFirst({ where: { userId }, orderBy: { scannedAt: 'desc' } }));
  if (!row) return getSampleProject();

  const project = { historyId: row.id, analysis: row.analysisData };
  cache(userId, project);
  return project;
}

/** Runs after the sign-in check. Everything the request does afterwards sees this account's project. */
export const withActiveProject = async (req, _res, next) => {
  try {
    currentRequest.run(await openProjectOf(req.user?.id), next);
  } catch (error) {
    next(error);
  }
};

export const activeProject = () => currentRequest.getStore() ?? getSampleProject();

/** The files of a project. Hosts that clear their disk lose them, and then only a new scan brings them back. */
export function projectDirectory({ analysis }) {
  const candidates = [analysis.scratchDir, path.resolve(process.cwd(), 'scratch', 'repos', `${analysis.owner}_${analysis.name}`)];
  const found = candidates.find((directory) => directory && fs.existsSync(directory));
  if (!found) throw new ApiError(409, `The files of ${analysis.fullName} are no longer on the server. Scan the project again to continue.`);
  return found;
}

export const activeProjectDirectory = () => projectDirectory(activeProject());
