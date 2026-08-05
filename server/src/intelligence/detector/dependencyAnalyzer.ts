import fs from 'fs';
import path from 'path';

export interface DependencyItem {
  name: string;
  version: string;
  type: 'production' | 'development' | 'peer';
  manifest: string;
}

export interface DependencyAnalysisResult {
  totalDependencies: number;
  dependencies: DependencyItem[];
  manifestsFound: string[];
}

export class DependencyAnalyzer {
  static analyze(dirPath: string): DependencyAnalysisResult {
    const dependencies: DependencyItem[] = [];
    const manifestsFound: string[] = [];

    // 1. package.json
    const packageJsonPath = path.join(dirPath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      manifestsFound.push('package.json');
      try {
        const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

        if (pkg.dependencies) {
          for (const [name, version] of Object.entries(pkg.dependencies)) {
            dependencies.push({ name, version: String(version), type: 'production', manifest: 'package.json' });
          }
        }
        if (pkg.devDependencies) {
          for (const [name, version] of Object.entries(pkg.devDependencies)) {
            dependencies.push({ name, version: String(version), type: 'development', manifest: 'package.json' });
          }
        }
      } catch (e) {}
    }

    // 2. requirements.txt
    const reqTxtPath = path.join(dirPath, 'requirements.txt');
    if (fs.existsSync(reqTxtPath)) {
      manifestsFound.push('requirements.txt');
      try {
        const lines = fs.readFileSync(reqTxtPath, 'utf8').split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed && !trimmed.startsWith('#')) {
            const parts = trimmed.split(/==|>=|<=|~/);
            dependencies.push({
              name: parts[0].trim(),
              version: parts[1] ? parts[1].trim() : 'latest',
              type: 'production',
              manifest: 'requirements.txt',
            });
          }
        }
      } catch (e) {}
    }

    // 3. Cargo.toml
    const cargoPath = path.join(dirPath, 'Cargo.toml');
    if (fs.existsSync(cargoPath)) {
      manifestsFound.push('Cargo.toml');
    }

    // 4. pom.xml
    const pomPath = path.join(dirPath, 'pom.xml');
    if (fs.existsSync(pomPath)) {
      manifestsFound.push('pom.xml');
    }

    // 5. composer.json
    const composerPath = path.join(dirPath, 'composer.json');
    if (fs.existsSync(composerPath)) {
      manifestsFound.push('composer.json');
    }

    return {
      totalDependencies: dependencies.length,
      dependencies,
      manifestsFound,
    };
  }
}
