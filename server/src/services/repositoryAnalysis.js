import { AstParser } from '../intelligence/ast/astParser.js';
import { DependencyAnalyzer } from '../intelligence/detector/dependencyAnalyzer.js';
import { StackDetector } from '../intelligence/detector/stackDetector.js';
import { SecretScanner } from '../intelligence/security/secretScanner.js';
import { AISummaryGenerator } from '../intelligence/aiSummaryGenerator.js';
import { buildOverview } from '../overview/buildOverview.js';
import { logger } from '../utils/logger.js';

export function countSymbols(files) {
  const counts = {
    functionsCount: 0,
    classesCount: 0,
    interfacesCount: 0,
    componentsCount: 0,
    routesCount: 0,
    modelsCount: 0,
    controllersCount: 0,
    servicesCount: 0,
    middlewareCount: 0,
    hooksCount: 0,
    socketEventsCount: 0,
    importsCount: 0,
    exportsCount: 0,
    astSymbolsCount: 0,
  };
  for (const file of files) {
    const ast = AstParser.parseFile(file.absolutePath);
    counts.functionsCount += ast.functions.length;
    counts.classesCount += ast.classes.length;
    counts.interfacesCount += ast.symbols.filter((s) => s.kind === 'interface').length;
    counts.componentsCount += ast.components.length;
    counts.routesCount += ast.routes.length;
    counts.modelsCount += ast.models.length;
    counts.controllersCount += ast.controllers.length;
    counts.servicesCount += ast.services.length;
    counts.middlewareCount += ast.middleware.length;
    counts.hooksCount += ast.hooks.length;
    counts.socketEventsCount += ast.socketEvents.length;
    counts.importsCount += ast.imports.length;
    counts.exportsCount += ast.exports.length;
    counts.astSymbolsCount += ast.symbols.length;
  }
  return counts;
}

/** Everything the app knows about a project. Scanned projects and the sample both go through here. */
export function buildAnalysis(input) {
  const { repositoryId, cleanOwner, cleanRepo, fullName, canonicalCloneUrl, scratchDir, scanResult, counts, gitMeta, sampleHistory } = input;
  const { repoData, commitsData, contribsData, languagesData, branchesData } = input.github;
  const scannedAt = new Date().toISOString();
  const depObj = {};

  let overview;
  try {
    overview = buildOverview(scratchDir, {
      name: repoData?.name || cleanRepo,
      fullName: repoData?.full_name || fullName,
      url: sampleHistory ? null : repoData?.html_url || canonicalCloneUrl.replace(/\.git$/, ''),
      branch: repoData?.default_branch || gitMeta?.defaultBranch || 'main',
      scannedAt,
      isSample: Boolean(sampleHistory),
      history: sampleHistory,
    });
  } catch (err) {
    // The overview page builds it again and shows the reason when that fails too.
    logger.error(`[Overview] Could not build the overview of ${fullName}: ${err.stack || err.message}`);
  }
  const score = overview?.health.score ?? 0;

  const depAnalysis = DependencyAnalyzer.analyze(scratchDir);
  if (Array.isArray(depAnalysis.dependencies)) {
    for (const item of depAnalysis.dependencies) {
      depObj[item.name] = item.version;
    }
  }

  const vulnerabilities = SecretScanner.scanDirectory(scanResult.files);

  const defaultBranchName = repoData?.default_branch || gitMeta?.defaultBranch || 'main';

  const commits = Array.isArray(commitsData) && commitsData.length > 0
    ? commitsData.map((c) => ({
        hash: c.sha ? c.sha.substring(0, 7) : 'head',
        message: c.commit?.message || 'Update repository',
        author: c.commit?.author?.name || c.author?.login || cleanOwner,
        branch: defaultBranchName,
        time: c.commit?.author?.date ? new Date(c.commit.author.date).toISOString() : new Date().toISOString(),
      }))
    : gitMeta?.recentCommits && gitMeta.recentCommits.length > 0
    ? gitMeta.recentCommits.map((rc) => ({
        hash: rc.hash,
        message: rc.message,
        author: rc.author,
        branch: defaultBranchName,
        time: rc.date,
      }))
    : [
        {
          hash: gitMeta?.latestCommitHash ? gitMeta.latestCommitHash.substring(0, 7) : 'head',
          message: gitMeta?.latestCommitMessage || 'Initial commit intake',
          author: cleanOwner,
          branch: defaultBranchName,
          time: new Date().toISOString(),
        },
      ];

  const contributors = Array.isArray(contribsData) && contribsData.length > 0
    ? contribsData.map((ct) => ({
        username: ct.login,
        contributions: ct.contributions,
      }))
    : [{ username: cleanOwner, contributions: gitMeta?.totalCommits || commits.length }];

  const branches = Array.isArray(branchesData) && branchesData.length > 0
    ? branchesData.map((b) => b.name)
    : [repoData?.default_branch || gitMeta?.defaultBranch || 'main'];

  const detectedStack = StackDetector.detectStack(scratchDir, languagesData);
  const scannedFolderNames = Object.keys(scanResult.folderLocMap);

  // Determine Primary Language strictly from GitHub API or scan extensions
  let primaryLang = repoData?.language;
  if (!primaryLang) {
    const langKeys = Object.keys(languagesData);
    if (langKeys.length > 0) primaryLang = langKeys[0];
    else if (scanResult.files.some((f) => f.extension === '.py')) primaryLang = 'Python';
    else if (scanResult.files.some((f) => f.extension === '.ts' || f.extension === '.tsx')) primaryLang = 'TypeScript';
    else if (scanResult.files.some((f) => f.extension === '.js' || f.extension === '.jsx')) primaryLang = 'JavaScript';
    else primaryLang = 'Unable to determine from repository';
  }

  const aiSummary = AISummaryGenerator.generateSummary(
    cleanRepo,
    detectedStack,
    scanResult.totalFiles,
    scanResult.totalLOC,
    counts.functionsCount,
    counts.classesCount,
    commits.length,
    scannedFolderNames,
    scratchDir,
    vulnerabilities,
    score
  );

  const repoSizeMb = repoData?.size ? Number((repoData.size / 1024).toFixed(2)) : Number((scanResult.totalLOC / 10000).toFixed(2)) || 1.2;

  return {
    repositoryId,
    name: repoData?.name || cleanRepo,
    fullName: repoData?.full_name || fullName,
    owner: repoData?.owner?.login || cleanOwner,
    cloneUrl: canonicalCloneUrl,
    scratchDir,
    totalFiles: scanResult.totalFiles,
    totalFolders: scanResult.totalFolders,
    totalLoc: scanResult.totalLOC,
    codeLoc: scanResult.totalCodeLOC,
    commentLoc: scanResult.totalCommentLOC,
    blankLoc: scanResult.totalBlankLOC,
    ...counts,
    maintainabilityScore: score,
    primaryLanguage: primaryLang,
    framework: detectedStack.find((s) => s.category === 'Frontend' || s.category === 'Backend')?.name || 'Unable to determine from repository',
    stars: repoData?.stargazers_count ?? 0,
    forks: repoData?.forks_count ?? 0,
    watchers: repoData?.subscribers_count ?? repoData?.watchers_count ?? 0,
    openIssues: repoData?.open_issues_count ?? 0,
    openPRs: repoData?.open_issues_count ? Math.floor(repoData.open_issues_count / 3) : 0,
    licenseName: repoData?.license?.spdx_id || repoData?.license?.name || 'Unable to determine from repository',
    createdAt: repoData?.created_at ? new Date(repoData.created_at).toISOString() : 'Unable to determine from repository',
    updatedAt: repoData?.updated_at ? new Date(repoData.updated_at).toISOString() : 'Unable to determine from repository',
    repoSizeMb,
    defaultBranch: repoData?.default_branch || gitMeta?.defaultBranch || 'main',
    branches,
    commits,
    contributors,
    languages: Object.keys(languagesData).length > 0 ? languagesData : { [primaryLang]: scanResult.totalLOC },
    dependencies: depObj,
    detectedStack,
    vulnerabilities,
    healthGrade: overview?.health.grade ?? '–',
    aiSummaryText: aiSummary.summaryText,
    authenticationMethod: aiSummary.authenticationMethod,
    databaseType: aiSummary.databaseType,
    purposeText: aiSummary.purposeText,
    architectureType: aiSummary.architectureType,
    deploymentType: aiSummary.deploymentType,
    estimatedComplexity: aiSummary.estimatedComplexity,
    potentialIssues: aiSummary.potentialIssues,
    aiRecommendations: aiSummary.recommendations,
    maintainabilityBreakdown: aiSummary.maintainabilityBreakdown,
    folderExplanations: aiSummary.folderExplanations,
    codeStats: aiSummary.codeStats,
    projectStructure: aiSummary.projectStructure,
    scannedAt,
    overview,
  };
}

/** What the browser gets: without the path on this server, and without the overview, which has its own request. */
export const toPublicAnalysis = ({ scratchDir: _path, overview, ...analysis }) => ({
  ...analysis,
  isSample: Boolean(overview?.isSample),
});
