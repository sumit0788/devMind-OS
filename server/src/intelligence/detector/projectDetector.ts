import fs from 'fs';
import path from 'path';
import { ScannedFile } from '../scanner/repoScanner.js';

export interface ProjectDetectionResult {
  primaryLanguage: string;
  languages: string[];
  framework: string;
  frameworks: string[];
  packageManager: string;
}

export class ProjectDetector {
  static detect(dirPath: string, files: ScannedFile[]): ProjectDetectionResult {
    const filePaths = new Set(files.map((f) => f.relativePath.toLowerCase()));

    const languagesSet = new Set<string>();
    const frameworksSet = new Set<string>();
    let packageManager = 'npm';

    // Extension to language mapping
    for (const file of files) {
      switch (file.extension) {
        case '.ts':
        case '.tsx':
          languagesSet.add('TypeScript');
          break;
        case '.js':
        case '.jsx':
        case '.mjs':
        case '.cjs':
          languagesSet.add('JavaScript');
          break;
        case '.py':
          languagesSet.add('Python');
          break;
        case '.go':
          languagesSet.add('Go');
          break;
        case '.rs':
          languagesSet.add('Rust');
          break;
        case '.java':
          languagesSet.add('Java');
          break;
        case '.php':
          languagesSet.add('PHP');
          break;
        case '.cpp':
        case '.hpp':
        case '.cxx':
          languagesSet.add('C++');
          break;
        case '.cs':
          languagesSet.add('C#');
          break;
      }
    }

    // Package Manager detection
    if (filePaths.has('pnpm-lock.yaml')) packageManager = 'pnpm';
    else if (filePaths.has('yarn.lock')) packageManager = 'yarn';
    else if (filePaths.has('bun.lockb') || filePaths.has('bun.lock')) packageManager = 'bun';
    else if (filePaths.has('package-lock.json')) packageManager = 'npm';

    // Framework detection via manifest inspection
    const packageJsonPath = path.join(dirPath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };

        if (deps['next']) frameworksSet.add('Next.js');
        if (deps['react']) frameworksSet.add('React');
        if (deps['@angular/core']) frameworksSet.add('Angular');
        if (deps['vue']) frameworksSet.add('Vue');
        if (deps['express']) frameworksSet.add('Express');
        if (deps['@nestjs/core']) frameworksSet.add('NestJS');
      } catch (e) {
        // Ignore parse error
      }
    }

    // Python Framework detection
    if (filePaths.has('manage.py')) frameworksSet.add('Django');
    if (filePaths.has('app.py') || filePaths.has('main.py')) {
      const mainPyContent = fs.readFileSync(path.join(dirPath, filePaths.has('app.py') ? 'app.py' : 'main.py'), 'utf8');
      if (mainPyContent.includes('Flask')) frameworksSet.add('Flask');
      if (mainPyContent.includes('FastAPI')) frameworksSet.add('FastAPI');
    }

    // Java Framework detection
    if (filePaths.has('pom.xml') || filePaths.has('build.gradle')) {
      frameworksSet.add('Spring Boot');
    }

    // PHP Framework detection
    if (filePaths.has('artisan')) frameworksSet.add('Laravel');

    const languages = Array.from(languagesSet);
    const frameworks = Array.from(frameworksSet);

    return {
      primaryLanguage: languages[0] || 'TypeScript',
      languages,
      framework: frameworks[0] || 'React 18',
      frameworks,
      packageManager,
    };
  }
}
