import { ScannedFile } from '../scanner/repoScanner.js';

export interface ArchitectureComponent {
  layer: 'Controllers' | 'Services' | 'Routes' | 'Middleware' | 'Database / Models' | 'Utilities' | 'Config' | 'UI Components';
  fileCount: number;
  files: string[];
}

export interface ArchitectureGraph {
  components: ArchitectureComponent[];
  summary: Record<string, number>;
}

export class ArchClassifier {
  static classify(files: ScannedFile[]): ArchitectureGraph {
    const categories: Record<ArchitectureComponent['layer'], string[]> = {
      Controllers: [],
      Services: [],
      Routes: [],
      Middleware: [],
      'Database / Models': [],
      Utilities: [],
      Config: [],
      'UI Components': [],
    };

    for (const file of files) {
      const p = file.relativePath.toLowerCase();

      if (p.includes('controller')) categories['Controllers'].push(file.relativePath);
      else if (p.includes('service')) categories['Services'].push(file.relativePath);
      else if (p.includes('route')) categories['Routes'].push(file.relativePath);
      else if (p.includes('middleware')) categories['Middleware'].push(file.relativePath);
      else if (p.includes('model') || p.includes('schema') || p.includes('prisma') || p.includes('entity')) categories['Database / Models'].push(file.relativePath);
      else if (p.includes('util') || p.includes('helper')) categories['Utilities'].push(file.relativePath);
      else if (p.includes('config') || p.includes('env')) categories['Config'].push(file.relativePath);
      else if (p.includes('component') || p.includes('page') || p.includes('view') || p.endsWith('.tsx') || p.endsWith('.jsx')) categories['UI Components'].push(file.relativePath);
    }

    const components: ArchitectureComponent[] = Object.entries(categories).map(([layer, filesList]) => ({
      layer: layer as ArchitectureComponent['layer'],
      fileCount: filesList.length,
      files: filesList,
    }));

    const summary: Record<string, number> = {};
    for (const comp of components) {
      summary[comp.layer] = comp.fileCount;
    }

    return {
      components,
      summary,
    };
  }
}
