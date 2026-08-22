import path from 'path';
import { RepoScanner, FileMetadata } from '../intelligence/scanner/repoScanner.js';
import { AstParser, FileAstResult } from '../intelligence/ast/astParser.js';

export interface TwinGraphNode {
  id: string;
  label: string;
  path: string;
  category: 'file' | 'folder' | 'function' | 'class' | 'api' | 'service' | 'db_table' | 'dependency';
  size: number;
  linesOfCode: number;
  complexity: number;
  functionsCount: number;
  classesCount: number;
  dependenciesCount: number;
  dependentsCount: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  functions: string[];
  classes: string[];
  dependencies: string[];
  dependents: string[];
}

export interface TwinGraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'IMPORTS' | 'EXPORTS' | 'CALLS' | 'DEPENDS_ON' | 'ROUTES_TO' | 'USES' | 'EXTENDS' | 'IMPLEMENTS';
}

export interface TwinGraphData {
  repositoryName: string;
  totalNodes: number;
  totalEdges: number;
  nodes: TwinGraphNode[];
  edges: TwinGraphEdge[];
}

export class TwinGraphGenerator {
  static generateGraph(targetDir = process.cwd()): TwinGraphData {
    const scan = RepoScanner.scanDirectory(targetDir);
    const astResults: FileAstResult[] = scan.files.map((f) => AstParser.parseFile(f.absolutePath));

    const nodesMap = new Map<string, TwinGraphNode>();
    const edgesList: TwinGraphEdge[] = [];
    const edgeSet = new Set<string>();

    const dependentsMap = new Map<string, Set<string>>();
    const dependenciesMap = new Map<string, Set<string>>();

    // Step 1: Create File & Module Nodes
    for (const file of scan.files) {
      const fileId = file.relativePath;
      const basename = path.basename(file.relativePath);
      const ast = astResults.find((a) => a.filePath === file.absolutePath) || AstParser.parseFile(file.absolutePath);

      let category: TwinGraphNode['category'] = 'file';
      const p = file.relativePath.toLowerCase();
      if (p.includes('controller')) category = 'api';
      else if (p.includes('service')) category = 'service';
      else if (p.includes('model') || p.includes('schema') || p.includes('prisma')) category = 'db_table';
      else if (p.includes('folder') || p.endsWith('/')) category = 'folder';

      nodesMap.set(fileId, {
        id: fileId,
        label: basename,
        path: file.relativePath,
        category,
        size: Math.max(15, Math.min(60, Math.round(file.linesOfCode / 8))),
        linesOfCode: file.linesOfCode,
        complexity: ast.complexityScore,
        functionsCount: ast.functions.length,
        classesCount: ast.classes.length,
        dependenciesCount: ast.imports.length,
        dependentsCount: 0,
        riskLevel: file.linesOfCode > 400 || ast.complexityScore > 15 ? 'HIGH' : file.linesOfCode > 200 ? 'MEDIUM' : 'LOW',
        functions: ast.functions,
        classes: ast.classes,
        dependencies: ast.imports.map((imp) => imp.substring(0, 40)),
        dependents: [],
      });

      dependentsMap.set(fileId, new Set<string>());
      dependenciesMap.set(fileId, new Set<string>());
    }

    // Step 2: Extract AST Import & Calling Relationships
    for (const file of scan.files) {
      const sourceId = file.relativePath;
      const ast = astResults.find((a) => a.filePath === file.absolutePath);
      if (!ast) continue;

      for (const rawImp of ast.imports) {
        // Extract imported path/module
        let targetId = '';
        const match = rawImp.match(/from\ ['"]([^'"]+)['"]/);
        const targetPath = match ? match[1] : '';

        if (targetPath) {
          // Resolve relative file
          if (targetPath.startsWith('.')) {
            const currentDir = path.dirname(sourceId);
            const resolved = path.normalize(path.join(currentDir, targetPath)).replace(/\\/g, '/');
            
            // Match against scanned file relative paths
            const matchedFile = scan.files.find((f) => f.relativePath === resolved || f.relativePath.startsWith(resolved));
            if (matchedFile) {
              targetId = matchedFile.relativePath;
            }
          } else {
            // External package dependency
            targetId = `pkg:${targetPath}`;
            if (!nodesMap.has(targetId)) {
              nodesMap.set(targetId, {
                id: targetId,
                label: targetPath,
                path: targetPath,
                category: 'dependency',
                size: 15,
                linesOfCode: 0,
                complexity: 1,
                functionsCount: 0,
                classesCount: 0,
                dependenciesCount: 0,
                dependentsCount: 0,
                riskLevel: 'LOW',
                functions: [],
                classes: [],
                dependencies: [],
                dependents: [],
              });
              dependentsMap.set(targetId, new Set<string>());
              dependenciesMap.set(targetId, new Set<string>());
            }
          }
        }

        if (targetId && targetId !== sourceId) {
          const edgeKey = `${sourceId}->${targetId}:IMPORTS`;
          if (!edgeSet.has(edgeKey)) {
            edgeSet.add(edgeKey);
            edgesList.push({
              id: edgeKey,
              source: sourceId,
              target: targetId,
              type: 'IMPORTS',
            });
            dependentsMap.get(targetId)?.add(sourceId);
            dependenciesMap.get(sourceId)?.add(targetId);
          }
        }
      }

      // Route to Controller Relationships
      for (const route of ast.routes) {
        for (const [otherId, node] of nodesMap.entries()) {
          if (otherId !== sourceId && (route.toLowerCase().includes(node.label.replace(/\.[^/.]+$/, '').toLowerCase()))) {
            const edgeKey = `${sourceId}->${otherId}:ROUTES_TO`;
            if (!edgeSet.has(edgeKey)) {
              edgeSet.add(edgeKey);
              edgesList.push({
                id: edgeKey,
                source: sourceId,
                target: otherId,
                type: 'ROUTES_TO',
              });
            }
          }
        }
      }
    }

    // Step 3: Compute Dependents & Dependents Counts
    for (const [nodeId, node] of nodesMap.entries()) {
      const deps = dependentsMap.get(nodeId);
      const dependentsList = deps ? Array.from(deps) : [];
      node.dependentsCount = dependentsList.length;
      node.dependents = dependentsList;

      // Update Risk Level dynamically based on centrality & dependents
      if (node.dependentsCount >= 5 || (node.category === 'api' && node.dependentsCount >= 3)) {
        node.riskLevel = 'CRITICAL';
      } else if (node.dependentsCount >= 3) {
        node.riskLevel = 'HIGH';
      }
    }

    const repoName = path.basename(targetDir);
    const nodes = Array.from(nodesMap.values());

    return {
      repositoryName: repoName,
      totalNodes: nodes.length,
      totalEdges: edgesList.length,
      nodes,
      edges: edgesList,
    };
  }
}
