import { RepoScanner } from '../intelligence/scanner/repoScanner.js';
import { AstParser } from '../intelligence/ast/astParser.js';

export interface TwinGraphNode {
  id: string;
  label: string;
  category: 'file' | 'function' | 'class' | 'api' | 'db_table' | 'dependency';
  size: number;
}

export interface TwinGraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'imports' | 'calls' | 'queries' | 'serves';
}

export interface TwinGraphData {
  nodes: TwinGraphNode[];
  edges: TwinGraphEdge[];
}

export class TwinGraphGenerator {
  static generateGraph(targetDir = process.cwd()): TwinGraphData {
    const scan = RepoScanner.scanDirectory(targetDir);
    const astResults = scan.files.slice(0, 30).map((f) => AstParser.parseFile(f.absolutePath));

    const nodes: TwinGraphNode[] = [];
    const edges: TwinGraphEdge[] = [];
    const nodeSet = new Set<string>();

    for (const file of scan.files.slice(0, 20)) {
      const fileNodeId = `node_file_${file.relativePath}`;
      if (!nodeSet.has(fileNodeId)) {
        nodeSet.add(fileNodeId);
        nodes.push({
          id: fileNodeId,
          label: file.relativePath.split('/').pop() || file.relativePath,
          category: 'file',
          size: Math.max(15, Math.min(45, Math.round(file.linesOfCode / 10))),
        });
      }
    }

    for (const ast of astResults) {
      const sourceId = `node_file_${ast.filePath}`;

      for (const imp of ast.imports.slice(0, 3)) {
        const targetId = imp.startsWith('.') ? `node_file_${imp}` : `node_dep_${imp}`;
        if (!nodeSet.has(targetId)) {
          nodeSet.add(targetId);
          nodes.push({
            id: targetId,
            label: imp,
            category: imp.startsWith('.') ? 'file' : 'dependency',
            size: 20,
          });
        }
        edges.push({
          id: `edge_${sourceId}_${targetId}`,
          source: sourceId,
          target: targetId,
          type: 'imports',
        });
      }
    }

    return {
      nodes,
      edges,
    };
  }
}
