import { RepoScanner } from '../../intelligence/scanner/repoScanner.js';
import { AstParser } from '../../intelligence/ast/astParser.js';

export class CodeQualityEngine {
  static analyze(targetDir = process.cwd()) {
    const scan = RepoScanner.scanDirectory(targetDir);
    const issues = [];
    let debtHours = 0;

    for (const file of scan.files.slice(0, 40)) {
      if (file.linesOfCode > 300) {
        issues.push({
          id: `debt_file_${issues.length + 1}`,
          type: 'LARGE_COMPONENT',
          filePath: file.relativePath,
          description: `File exceeds 300 Lines of Code (${file.linesOfCode} LOC). Consider modularizing into smaller subcomponents.`,
          debtHoursEstimate: 2.5,
        });
        debtHours += 2.5;
      }

      if (['.ts', '.tsx', '.js', '.jsx'].includes(file.extension)) {
        const ast = AstParser.parseFile(file.absolutePath);
        if (ast.functions.length > 8) {
          issues.push({
            id: `debt_fn_${issues.length + 1}`,
            type: 'LONG_FUNCTION',
            filePath: file.relativePath,
            description: `High function density: ${ast.functions.length} functions defined in a single file.`,
            debtHoursEstimate: 1.5,
          });
          debtHours += 1.5;
        }
      }
    }

    const maintainabilityScore = Math.max(0, Math.min(100, Math.round(100 - debtHours * 2)));

    return {
      maintainabilityScore,
      technicalDebtHours: Math.round(debtHours * 10) / 10,
      totalIssues: issues.length,
      issues,
    };
  }
}
