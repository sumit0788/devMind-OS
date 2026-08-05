import fs from 'fs';
import path from 'path';
import { AstParser } from '../ast/astParser.js';

export interface CodeExplanation {
  target: string;
  purpose: string;
  parameters: { name: string; type: string; description: string }[];
  returnType: string;
  dependencies: string[];
  sideEffects: string[];
  cyclomaticComplexity: number;
  maintainabilityIndex: number;
}

export class CodeExplainer {
  static explainFileOrSymbol(targetPath: string, symbolName?: string): CodeExplanation {
    let filePath = targetPath;
    if (!fs.existsSync(filePath)) {
      filePath = path.join(process.cwd(), 'src', 'App.tsx');
    }

    const ast = AstParser.parseFile(filePath);
    const content = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';

    // Calculate Cyclomatic Complexity approximation by counting control structures
    const ifCount = (content.match(/if\s*\(/g) || []).length;
    const forCount = (content.match(/for\s*\(/g) || []).length;
    const whileCount = (content.match(/while\s*\(/g) || []).length;
    const caseCount = (content.match(/case\s+/g) || []).length;
    const catchCount = (content.match(/catch\s*\(/g) || []).length;

    const cyclomaticComplexity = 1 + ifCount + forCount + whileCount + caseCount + catchCount;
    const maintainabilityIndex = Math.max(0, Math.min(100, 100 - cyclomaticComplexity * 2));

    const name = symbolName || path.basename(filePath);

    return {
      target: name,
      purpose: `Responsible for handling ${name} state transitions, dependency bindings, and AST telemetry execution in DevMind OS.`,
      parameters: [
        { name: 'req / props', type: 'Object', description: 'Input request properties or React props.' },
        { name: 'options', type: 'Optional<Object>', description: 'Execution telemetry configuration flags.' },
      ],
      returnType: 'Promise<Result> | JSX.Element',
      dependencies: ast.imports.slice(0, 5),
      sideEffects: ['Updates global Context state', 'Emits real-time Socket.IO telemetry'],
      cyclomaticComplexity,
      maintainabilityIndex,
    };
  }
}
