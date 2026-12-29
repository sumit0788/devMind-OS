import path from 'path';
import { RepositoryIndexBuilder } from './repositoryIndex.js';

export interface TwinGraphNode {
  id: string;
  label: string;
  path: string;
  category: 'file' | 'folder' | 'function' | 'class' | 'api' | 'service' | 'db_table' | 'dependency' | 'test';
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
  line?: number;
}

export interface TwinGraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'IMPORTS' | 'EXPORTS' | 'CALLS' | 'DEPENDS_ON' | 'ROUTES_TO' | 'USES' | 'EXTENDS' | 'IMPLEMENTS';
  evidence?: {
    file: string;
    line: number;
    snippet: string;
    relationship: string;
  };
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
    const index = RepositoryIndexBuilder.build(targetDir);
    const nodes = new Map<string, TwinGraphNode>();
    const edges: TwinGraphEdge[] = [];
    const edgeIds = new Set<string>();
    const dependencyNames = new Map<string, string>();

    for (const file of index.files) {
      const dependents = Array.from(index.importDependents.get(file.relativePath) || []);
      nodes.set(file.relativePath, {
        id: file.relativePath,
        label: path.basename(file.relativePath),
        path: file.relativePath,
        category: file.category,
        size: Math.max(15, Math.min(60, Math.round(file.linesOfCode / 8))),
        linesOfCode: file.linesOfCode,
        complexity: file.complexity,
        functionsCount: file.symbols.filter((symbol) => ['function', 'component', 'hook'].includes(symbol.kind)).length,
        classesCount: file.symbols.filter((symbol) => ['class', 'interface', 'type'].includes(symbol.kind)).length,
        dependenciesCount: file.imports.length,
        dependentsCount: dependents.length,
        riskLevel: this.riskLevel(file.linesOfCode, file.complexity, dependents.length, file.category),
        functions: file.symbols.filter((symbol) => ['function', 'component', 'hook'].includes(symbol.kind)).map((symbol) => symbol.name),
        classes: file.symbols.filter((symbol) => ['class', 'interface', 'type'].includes(symbol.kind)).map((symbol) => symbol.name),
        dependencies: file.imports.map((imp) => imp.resolvedFile || imp.packageName || imp.source),
        dependents,
      });

      for (const symbol of file.symbols) {
        const category = symbol.kind === 'class' ? 'class' : 'function';
        nodes.set(symbol.id, {
          id: symbol.id,
          label: symbol.name,
          path: symbol.filePath,
          category,
          size: 18,
          linesOfCode: Math.max(1, symbol.endLine - symbol.line + 1),
          complexity: file.complexity,
          functionsCount: category === 'function' ? 1 : 0,
          classesCount: category === 'class' ? 1 : 0,
          dependenciesCount: 0,
          dependentsCount: index.callEdges.filter((edge) => edge.targetSymbolId === symbol.id).length,
          riskLevel: 'LOW',
          functions: category === 'function' ? [symbol.name] : [],
          classes: category === 'class' ? [symbol.name] : [],
          dependencies: [],
          dependents: index.callEdges.filter((edge) => edge.targetSymbolId === symbol.id).map((edge) => edge.sourceFile),
          line: symbol.line,
        });
        this.pushEdge(edges, edgeIds, file.relativePath, symbol.id, 'EXPORTS', {
          file: symbol.filePath,
          line: symbol.line,
          snippet: symbol.snippet,
          relationship: `declares ${symbol.name}`,
        });
      }

      for (const route of file.routes) {
        nodes.set(route.id, {
          id: route.id,
          label: `${route.method.toUpperCase()} ${route.routePath}`,
          path: route.filePath,
          category: 'api',
          size: 18,
          linesOfCode: 1,
          complexity: 1,
          functionsCount: 0,
          classesCount: 0,
          dependenciesCount: 0,
          dependentsCount: 0,
          riskLevel: 'MEDIUM',
          functions: route.handler ? [route.handler] : [],
          classes: [],
          dependencies: [],
          dependents: [],
          line: route.line,
        });
        this.pushEdge(edges, edgeIds, file.relativePath, route.id, 'ROUTES_TO', {
          file: route.filePath,
          line: route.line,
          snippet: route.snippet,
          relationship: `declares route ${route.method.toUpperCase()} ${route.routePath}`,
        });
      }
    }

    for (const [packageName] of index.externalDependencies.entries()) {
      const id = `pkg:${packageName}`;
      dependencyNames.set(packageName, id);
      nodes.set(id, {
        id,
        label: packageName,
        path: packageName,
        category: 'dependency',
        size: 15,
        linesOfCode: 0,
        complexity: 1,
        functionsCount: 0,
        classesCount: 0,
        dependenciesCount: 0,
        dependentsCount: index.externalDependencies.get(packageName)?.length || 0,
        riskLevel: 'LOW',
        functions: [],
        classes: [],
        dependencies: [],
        dependents: index.externalDependencies.get(packageName)?.map((item) => item.file) || [],
      });
    }

    for (const edge of index.importEdges) {
      this.pushEdge(edges, edgeIds, edge.source, edge.target, 'IMPORTS', edge.evidence);
    }

    for (const file of index.files) {
      for (const imp of file.imports) {
        if (!imp.packageName) continue;
        const target = dependencyNames.get(imp.packageName);
        if (target) {
          this.pushEdge(edges, edgeIds, file.relativePath, target, 'IMPORTS', {
            file: file.relativePath,
            line: imp.line,
            snippet: imp.snippet,
            relationship: `imports package ${imp.packageName}`,
          });
        }
      }
    }

    for (const edge of index.callEdges) {
      this.pushEdge(edges, edgeIds, edge.sourceFile, edge.targetSymbolId, 'CALLS', edge.evidence);
    }

    for (const edge of index.routeEdges) {
      this.pushEdge(edges, edgeIds, edge.routeId, edge.handlerSymbolId, 'ROUTES_TO', edge.evidence);
    }

    const nodeList = Array.from(nodes.values());
    return {
      repositoryName: index.repositoryName,
      totalNodes: nodeList.length,
      totalEdges: edges.length,
      nodes: nodeList,
      edges,
    };
  }

  private static pushEdge(
    edges: TwinGraphEdge[],
    edgeIds: Set<string>,
    source: string,
    target: string,
    type: TwinGraphEdge['type'],
    evidence?: TwinGraphEdge['evidence']
  ) {
    const id = `${source}->${target}:${type}`;
    if (edgeIds.has(id) || source === target) return;
    edgeIds.add(id);
    edges.push({ id, source, target, type, evidence });
  }

  private static riskLevel(
    linesOfCode: number,
    complexity: number,
    dependents: number,
    category: TwinGraphNode['category']
  ): TwinGraphNode['riskLevel'] {
    if (dependents >= 5 || (category === 'api' && dependents >= 3)) return 'CRITICAL';
    if (dependents >= 3 || complexity > 15 || linesOfCode > 400) return 'HIGH';
    if (dependents >= 1 || complexity > 8 || linesOfCode > 200 || category === 'api') return 'MEDIUM';
    return 'LOW';
  }
}
