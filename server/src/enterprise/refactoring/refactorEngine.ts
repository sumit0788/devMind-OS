import { CodeQualityEngine } from '../quality/codeQualityEngine.js';

export interface RefactoringSuggestion {
  id: string;
  type: 'FILE_SPLIT' | 'COMPONENT_EXTRACTION' | 'FOLDER_RESTRUCTURE' | 'DEPENDENCY_CLEANUP';
  filePath: string;
  title: string;
  recommendation: string;
  estimatedEffort: string;
  impactScore: number;
}

export class RefactorEngine {
  static suggest(targetDir = process.cwd()): RefactoringSuggestion[] {
    const quality = CodeQualityEngine.analyze(targetDir);
    const suggestions: RefactoringSuggestion[] = [];

    for (const issue of quality.issues) {
      if (issue.type === 'LARGE_COMPONENT') {
        suggestions.push({
          id: `refactor_${suggestions.length + 1}`,
          type: 'FILE_SPLIT',
          filePath: issue.filePath,
          title: `Split large file ${issue.filePath}`,
          recommendation: `Extract child subcomponents into separate files under a subfolder to maintain single responsibility.`,
          estimatedEffort: '2 hours',
          impactScore: 8.5,
        });
      } else if (issue.type === 'LONG_FUNCTION') {
        suggestions.push({
          id: `refactor_${suggestions.length + 1}`,
          type: 'COMPONENT_EXTRACTION',
          filePath: issue.filePath,
          title: `Extract custom hooks from ${issue.filePath}`,
          recommendation: `Extract state and async fetch logic into custom React hooks (e.g. useTelemetry, useScanData).`,
          estimatedEffort: '1.5 hours',
          impactScore: 7.8,
        });
      }
    }

    if (suggestions.length === 0) {
      suggestions.push({
        id: 'refactor_1',
        type: 'FOLDER_RESTRUCTURE',
        filePath: 'server/src/controllers',
        title: 'Modularize controller handlers into domain modules',
        recommendation: 'Keep controllers thin by delegating complex business logic exclusively to service layer classes.',
        estimatedEffort: '1 hour',
        impactScore: 9.0,
      });
    }

    return suggestions;
  }
}
