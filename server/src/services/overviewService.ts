import { prisma } from '../config/database.js';
import { buildOverview } from '../overview/buildOverview.js';
import { OVERVIEW_VERSION, ProjectOverview } from '../overview/types.js';
import { logger } from '../utils/logger.js';
import { OpenProject, projectDirectory } from './activeProject.js';

/** The stored report. Projects scanned before it existed, or before it last changed, get it built from their files. */
export async function overviewOf(project: OpenProject): Promise<ProjectOverview> {
  const { analysis, historyId } = project;
  if (analysis.overview?.version === OVERVIEW_VERSION) return analysis.overview;

  const overview = buildOverview(projectDirectory(project), {
    name: analysis.name,
    fullName: analysis.fullName,
    url: analysis.cloneUrl.replace(/\.git$/, ''),
    branch: analysis.defaultBranch,
    scannedAt: analysis.scannedAt,
    isSample: false,
  });
  Object.assign(analysis, { overview, maintainabilityScore: overview.health.score ?? 0, healthGrade: overview.health.grade ?? '–' });
  if (historyId) {
    try {
      await prisma.repositoryHistory.update({
        where: { id: historyId },
        data: { analysisData: analysis as any, maintainabilityScore: analysis.maintainabilityScore, healthGrade: analysis.healthGrade },
      });
    } catch (err: any) {
      logger.warn(`[Overview] The overview of ${analysis.fullName} could not be saved and will be built again next time: ${err.message}`);
    }
  }
  return overview;
}
