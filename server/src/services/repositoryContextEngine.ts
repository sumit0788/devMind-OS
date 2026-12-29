import path from 'path';
import fs from 'fs';
import { RepositoryAnalysisPayload } from './repositoryAnalysis.js';
import { IntentClassification, DepthLevel } from './intentDetector.js';
import { TwinGraphGenerator, TwinGraphNode } from '../twin/twinGraph.js';
import { ImpactAnalyzer, ImpactAnalysisResult } from '../twin/impactAnalyzer.js';
import { RiskEngine } from '../twin/riskEngine.js';
import { CodeSnippetExtractor, CodeSnippet } from './codeSnippetExtractor.js';

export interface GroundedEvidenceItem {
  type: 'FILE' | 'CONTROLLER' | 'SERVICE' | 'MODEL' | 'SECURITY_FINDING' | 'DEPENDENCY_EDGE' | 'IMPACT_NODE' | 'SNIPPET';
  file: string;
  lineStart?: number;
  lineEnd?: number;
  symbol?: string;
  reason: string;
  metrics?: {
    loc?: number;
    complexity?: number;
    dependentsCount?: number;
  };
}

export interface FileIntelligence {
  path: string;
  name: string;
  category: 'controller' | 'service' | 'route' | 'model' | 'middleware' | 'utility' | 'config' | 'test' | 'other';
  loc: number;
  complexity: number;
  importsCount: number;
  dependentsCount: number;
  dependents: string[];
  imports: string[];
  centralityScore: number;
  vulnerabilityCount: number;
}

export interface TypedDependencyEdge {
  from: string;
  to: string;
  type: 'imports' | 'calls' | 'route-to-controller' | 'controller-to-service' | 'service-to-db' | 'component-to-hook' | 'data-access';
  reason?: string;
}

export interface StructuredContext {
  repoName: string;
  fullName: string;
  primaryLanguage: string;
  framework: string;
  totalFiles: number;
  totalLoc: number;
  healthGrade: string;
  maintainabilityScore: number;
  architectureType: string;
  authenticationMethod: string;
  databaseType: string;
  stackSummary: string;
  folderExplanations: string;
  depthLevel: DepthLevel;
  fileIntelligenceMap: FileIntelligence[];
  topRiskyFiles: FileIntelligence[];
  authChainTrace: string[];
  extractedSnippets: CodeSnippet[];
  evidenceItems: GroundedEvidenceItem[];
  typedDependencies: TypedDependencyEdge[];
  targetFileIntelligence?: FileIntelligence;
  intentContextPrompt: string;
  impactAnalysis?: ImpactAnalysisResult;
}

export class RepositoryContextEngine {
  /**
   * Deduplicates evidence items using unique composite key (file + symbol + reason)
   */
  static deduplicateEvidence(evidenceList: GroundedEvidenceItem[]): GroundedEvidenceItem[] {
    const seen = new Set<string>();
    const result: GroundedEvidenceItem[] = [];

    for (const item of evidenceList) {
      const key = `${item.file.toLowerCase()}::${(item.symbol || '').toLowerCase()}::${item.reason.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    }

    return result;
  }

  static buildContext(
    classification: IntentClassification,
    repo: RepositoryAnalysisPayload | null,
    targetDir = process.cwd()
  ): StructuredContext {
    const repoName = repo?.name || 'Current Repository';
    const fullName = repo?.fullName || 'devmind-os/core';
    const primaryLanguage = repo?.primaryLanguage || 'TypeScript/JavaScript';
    const framework = repo?.framework || 'Express / Node.js';
    const totalFiles = repo?.totalFiles || 0;
    const totalLoc = repo?.totalLoc || 0;
    const healthGrade = repo?.healthGrade || 'B';
    const maintainabilityScore = repo?.maintainabilityScore || 75;
    const architectureType = repo?.architectureType || 'Layered Architecture';
    const authenticationMethod = repo?.authenticationMethod || 'JWT / Passport Session';
    const databaseType = repo?.databaseType || 'PostgreSQL / Prisma';
    const stackSummary = repo?.detectedStack.map((s) => `${s.name} (${s.category})`).join(', ') || 'Node.js, Express, TypeScript, PostgreSQL, Prisma';
    const folderExplanations = repo?.folderExplanations.map((f) => `${f.folderName}: ${f.explanation}`).join('; ') || '';
    const depthLevel = classification.depthLevel;

    // 1. Generate Digital Twin Topology & Construct File Intelligence Map
    const twinGraphData = TwinGraphGenerator.generateGraph(targetDir);

    const fileIntelligenceMap: FileIntelligence[] = twinGraphData.nodes.map((node) => {
      const dependents = twinGraphData.edges.filter((e) => e.target === node.id).map((e) => e.source);
      const imports = twinGraphData.edges.filter((e) => e.source === node.id).map((e) => e.target);
      const vulnerabilityCount = repo?.vulnerabilities.filter((v) => v.file.toLowerCase().includes(node.path.toLowerCase())).length || 0;

      const centralityScore = Math.round(
        (dependents.length * 4) + (node.complexity * 2) + (node.linesOfCode * 0.05) + (vulnerabilityCount * 10)
      );

      return {
        path: node.path,
        name: node.label,
        category: (node.category as FileIntelligence['category']) || 'other',
        loc: node.linesOfCode,
        complexity: node.complexity,
        importsCount: imports.length,
        dependentsCount: dependents.length,
        dependents,
        imports,
        centralityScore,
        vulnerabilityCount,
      };
    });

    const topRiskyFiles = [...fileIntelligenceMap].sort((a, b) => b.centralityScore - a.centralityScore).slice(0, 5);

    // 2. Build Typed Dependency Relationships from AST Edges
    const typedDependencies: TypedDependencyEdge[] = twinGraphData.edges.map((edge) => {
      const srcNode = twinGraphData.nodes.find((n) => n.id === edge.source);
      const tgtNode = twinGraphData.nodes.find((n) => n.id === edge.target);

      const fromPath = srcNode?.path || edge.source;
      const toPath = tgtNode?.path || edge.target;

      let edgeType: TypedDependencyEdge['type'] = 'imports';
      if (fromPath.includes('route') && toPath.includes('controller')) edgeType = 'route-to-controller';
      else if (fromPath.includes('controller') && toPath.includes('service')) edgeType = 'controller-to-service';
      else if (fromPath.includes('service') && (toPath.includes('model') || toPath.includes('db') || toPath.includes('prisma'))) edgeType = 'service-to-db';
      else if (fromPath.includes('component') && toPath.includes('use')) edgeType = 'component-to-hook';
      else if (edge.type === 'CALLS') edgeType = 'calls';

      return {
        from: fromPath,
        to: toPath,
        type: edgeType,
        reason: `${srcNode?.label || edge.source} ${edgeType.replace(/-/g, ' ')} ${tgtNode?.label || edge.target}`,
      };
    });

    // 3. Trace Authentication Chain
    const authFiles = fileIntelligenceMap.filter(
      (f) => f.path.toLowerCase().includes('auth') || f.path.toLowerCase().includes('passport') || f.path.toLowerCase().includes('jwt') || f.path.toLowerCase().includes('session')
    );
    const authChainTrace = authFiles.map((f) => `${f.name} (${f.category.toUpperCase()}, ${f.loc} LOC, ${f.dependentsCount} dependents)`);

    const rawEvidenceItems: GroundedEvidenceItem[] = [];
    const extractedSnippets: CodeSnippet[] = [];
    let impactAnalysis: ImpactAnalysisResult | undefined;
    let intentContextPrompt = '';
    let targetFileIntelligence: FileIntelligence | undefined;

    // 4. FILE-SPECIFIC TARGET RESOLUTION
    if (classification.extractedTarget) {
      const targetQuery = classification.extractedTarget.toLowerCase();
      targetFileIntelligence = fileIntelligenceMap.find(
        (f) => f.path.toLowerCase().includes(targetQuery) || f.name.toLowerCase().includes(targetQuery)
      );

      if (targetFileIntelligence) {
        rawEvidenceItems.push({
          type: 'FILE',
          file: targetFileIntelligence.path,
          symbol: targetFileIntelligence.name,
          reason: `Targeted File (${targetFileIntelligence.category.toUpperCase()})`,
          metrics: { loc: targetFileIntelligence.loc, complexity: targetFileIntelligence.complexity, dependentsCount: targetFileIntelligence.dependentsCount },
        });

        // Extract targeted source code snippet
        const snip = CodeSnippetExtractor.extractSnippet(targetFileIntelligence.path, targetDir, 50);
        if (snip) {
          extractedSnippets.push(snip);
          rawEvidenceItems.push({
            type: 'SNIPPET',
            file: snip.filePath,
            lineStart: 1,
            lineEnd: snip.lineCount,
            reason: `Targeted Source Snippet (${snip.lineCount} Lines)`,
          });
        }
      }
    }

    // 5. CODE SNIPPET EXTRACTION FOR DEEP & EXPERT MODES
    if (depthLevel === 'DEEP' || depthLevel === 'EXPERT') {
      let targetSnippets: string[] = [];

      if (classification.intent === 'AUTHENTICATION_TRACE') {
        targetSnippets = authFiles.map((f) => f.path);
        if (targetSnippets.length === 0) {
          targetSnippets = ['server/src/controllers/auth.controller.ts', 'server/src/config/passport.ts', 'server/src/middleware/auth.middleware.ts'];
        }
      } else if (classification.intent === 'CHANGE_IMPACT' && classification.extractedTarget) {
        const targetNode = twinGraphData.nodes.find((n) => n.id.toLowerCase().includes(classification.extractedTarget!.toLowerCase()));
        if (targetNode) targetSnippets.push(targetNode.path);
      } else if (classification.intent === 'REPOSITORY_IMPROVEMENT' || classification.intent === 'MOST_RISKY_FILE' || depthLevel === 'EXPERT') {
        targetSnippets = topRiskyFiles.slice(0, 3).map((f) => f.path);
      }

      targetSnippets.forEach((fileP) => {
        const snip = CodeSnippetExtractor.extractSnippet(fileP, targetDir, depthLevel === 'EXPERT' ? 50 : 35);
        if (snip && !extractedSnippets.some((s) => s.filePath === snip.filePath)) {
          extractedSnippets.push(snip);
          rawEvidenceItems.push({
            type: 'SNIPPET',
            file: snip.filePath,
            lineStart: 1,
            lineEnd: snip.lineCount,
            reason: `Extracted Snippet (${snip.lineCount} Lines)`,
          });
        }
      });
    }

    // 6. INTENT & DEPTH CONTEXT COMPILATION
    if (classification.intent === 'CHANGE_IMPACT') {
      const targetQuery = classification.extractedTarget || 'auth.middleware.ts';
      const targetNode = twinGraphData.nodes.find(
        (n) => n.id.toLowerCase().includes(targetQuery.toLowerCase()) || n.label.toLowerCase().includes(targetQuery.toLowerCase())
      ) || twinGraphData.nodes[0];

      if (targetNode) {
        impactAnalysis = ImpactAnalyzer.analyzeTarget(targetNode.id, targetDir);
        const riskScore = RiskEngine.evaluateImpact(impactAnalysis);

        rawEvidenceItems.push({
          type: 'FILE',
          file: impactAnalysis.target.path,
          reason: `Primary Impact Target (${impactAnalysis.target.category.toUpperCase()})`,
          metrics: { loc: impactAnalysis.target.linesOfCode, complexity: impactAnalysis.target.complexity },
        });

        impactAnalysis.blastRadius.directImpactFiles.forEach((f) => {
          rawEvidenceItems.push({
            type: 'IMPACT_NODE',
            file: f,
            reason: 'Direct Upstream Dependent (Will be affected if target changes)',
          });
        });

        intentContextPrompt = `CHANGE IMPACT AUDIT MODE FOR TARGET: "${impactAnalysis.target.name}"
Target File Path: ${impactAnalysis.target.path} (LOC: ${impactAnalysis.target.linesOfCode}, Complexity: ${impactAnalysis.target.complexity})
Evaluated Risk Score: ${riskScore.score}/100 (${riskScore.category} RISK, Verdict: ${riskScore.finalVerdict})
Direct Upstream Dependents (${impactAnalysis.blastRadius.directImpactFiles.length}): ${impactAnalysis.blastRadius.directImpactFiles.join(', ')}
Indirect Upstream Dependents (${impactAnalysis.blastRadius.indirectImpactFiles.length}): ${impactAnalysis.blastRadius.indirectImpactFiles.join(', ')}
Affected REST APIs (${impactAnalysis.blastRadius.affectedApisCount}): ${impactAnalysis.blastRadius.affectedApis.join(', ') || 'None'}`;
      }
    } else if (classification.intent === 'REPOSITORY_IMPROVEMENT') {
      topRiskyFiles.slice(0, 3).forEach((f) => {
        rawEvidenceItems.push({
          type: 'FILE',
          file: f.path,
          reason: `Centrality Risk Score ${f.centralityScore} (${f.dependentsCount} dependents, ${f.loc} LOC, Complexity ${f.complexity})`,
          metrics: { loc: f.loc, complexity: f.complexity, dependentsCount: f.dependentsCount },
        });
      });

      intentContextPrompt = `REPOSITORY IMPROVEMENT & BLUEPRINT CONTEXT (Depth: ${depthLevel}):
Current Health Rating: ${maintainabilityScore}/100 (Grade ${healthGrade})
Total Codebase Scale: ${totalFiles} scanned files, ${totalLoc.toLocaleString()} LOC

Top Architectural Bottlenecks Discovered:
${topRiskyFiles.slice(0, 3).map((f, i) => `${i + 1}. \`${f.path}\` (${f.category.toUpperCase()}): LOC ${f.loc}, Complexity ${f.complexity}, ${f.dependentsCount} dependents. Imported by: ${f.dependents.join(', ')}`).join('\n')}

Security Findings Count: ${repo?.vulnerabilities.length || 0}`;
    } else if (classification.intent === 'AUTHENTICATION_TRACE') {
      authFiles.forEach((f) => {
        rawEvidenceItems.push({
          type: 'CONTROLLER',
          file: f.path,
          symbol: f.name,
          reason: `Authentication Module (${f.category.toUpperCase()})`,
          metrics: { loc: f.loc, dependentsCount: f.dependentsCount },
        });
      });

      intentContextPrompt = `AUTHENTICATION TRACE CONTEXT (Depth: ${depthLevel}):
Authentication Stack: ${authenticationMethod}
Discovered Auth Modules (${authFiles.length}):
${authFiles.map((f) => `- \`${f.path}\` (${f.loc} LOC, Imports: ${f.imports.join(', ') || 'none'}, Dependents: ${f.dependents.join(', ') || 'none'})`).join('\n')}

Multi-Tier Request Lifecycle:
Client Component -> API Route -> Middleware (${authFiles.find((f) => f.path.includes('middleware'))?.name || 'auth.middleware.ts'}) -> Controller -> Service -> Model -> Database`;
    } else if (targetFileIntelligence) {
      intentContextPrompt = `TARGET FILE SPECIFIC CONTEXT FOR: "${targetFileIntelligence.name}"
Path: ${targetFileIntelligence.path}
Category: ${targetFileIntelligence.category.toUpperCase()}
Scale: ${targetFileIntelligence.loc} LOC, Complexity Score: ${targetFileIntelligence.complexity}
Imports (${targetFileIntelligence.importsCount}): ${targetFileIntelligence.imports.join(', ') || 'None'}
Dependents (${targetFileIntelligence.dependentsCount}): ${targetFileIntelligence.dependents.join(', ') || 'None'}`;
    } else {
      fileIntelligenceMap.slice(0, 5).forEach((f) => {
        rawEvidenceItems.push({
          type: 'FILE',
          file: f.path,
          reason: `Core ${f.category.toUpperCase()} Module`,
          metrics: { loc: f.loc, complexity: f.complexity },
        });
      });

      intentContextPrompt = `GENERAL REPOSITORY INTELLIGENCE (Depth: ${depthLevel}):
Codebase: ${fullName} (${totalFiles} files | ${totalLoc.toLocaleString()} LOC)
Stack: ${stackSummary}
Architecture: ${architectureType}`;
    }

    // 7. Deduplicate Evidence List
    const evidenceItems = this.deduplicateEvidence(rawEvidenceItems);

    return {
      repoName,
      fullName,
      primaryLanguage,
      framework,
      totalFiles,
      totalLoc,
      healthGrade,
      maintainabilityScore,
      architectureType,
      authenticationMethod,
      databaseType,
      stackSummary,
      folderExplanations,
      depthLevel,
      fileIntelligenceMap,
      topRiskyFiles,
      authChainTrace,
      extractedSnippets,
      evidenceItems,
      typedDependencies,
      targetFileIntelligence,
      intentContextPrompt,
      impactAnalysis,
    };
  }
}
