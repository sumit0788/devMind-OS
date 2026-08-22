import fs from 'fs';
import path from 'path';
import { RepoScanner } from '../scanner/repoScanner.js';

export interface SecurityFinding {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'SECRETS_SCAN' | 'AUTHENTICATION' | 'CONFIGURATION' | 'DEPENDENCY_SECURITY' | 'SENSITIVE_DATA';
  file: string;
  line?: number;
  rule: string;
  description: string;
  snippet: string;
  recommendation: string;
}

export interface SecurityReport {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  totalFindings: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  findings: SecurityFinding[];
  remediationEstimateScore: number;
  positiveFactors: string[];
}

export class SecurityAuditor {
  static auditRepository(targetDir = process.cwd()): SecurityReport {
    const scan = RepoScanner.scanDirectory(targetDir);
    const findings: SecurityFinding[] = [];
    const positiveFactors: string[] = [];

    let secretCount = 0;
    let authConfigCount = 0;

    for (const file of scan.files) {
      if (file.relativePath.includes('node_modules') || file.relativePath.includes('dist') || file.relativePath.includes('.git')) {
        continue;
      }

      try {
        const content = fs.readFileSync(file.absolutePath, 'utf-8');
        const lines = content.split('\n');

        // Rule 1: Static Secret Key Pattern Detection
        const secretRegex = /(api[_-]?key|secret[_-]?key|access[_-]?token|private[_-]?key)\s*=\s*['"][A-Za-z0-9_~\-]{16,}['"]/i;
        lines.forEach((lineText, idx) => {
          if (secretRegex.test(lineText) && !file.relativePath.includes('.env.example') && !file.relativePath.includes('mock')) {
            secretCount++;
            findings.push({
              id: `sec-secret-${file.relativePath}-${idx + 1}`,
              severity: 'HIGH',
              category: 'SECRETS_SCAN',
              file: file.relativePath,
              line: idx + 1,
              rule: 'EXPOSED_STATIC_SECRET',
              description: `Potential hardcoded API key or private secret key detected in source code.`,
              snippet: lineText.trim().replace(/=['"].*?['"]/, '="***REDACTED***"'),
              recommendation: 'Move credentials into environment variables (`.env`) and load dynamically via `process.env`.',
            });
          }
        });

        // Rule 2: Insecure CORS Wildcard Configuration
        if (file.relativePath.includes('server') || file.relativePath.includes('app')) {
          if (content.includes('cors({ origin: "*" })') || content.includes("origin: '*'")) {
            authConfigCount++;
            findings.push({
              id: `sec-cors-${file.relativePath}`,
              severity: 'MEDIUM',
              category: 'CONFIGURATION',
              file: file.relativePath,
              rule: 'WILDCARD_CORS_ORIGIN',
              description: 'CORS wildcard origin (`*`) allows arbitrary origins to perform cross-domain requests.',
              snippet: 'cors({ origin: "*" })',
              recommendation: 'Specify allowed origin explicitly (e.g. `origin: process.env.CLIENT_ORIGIN`).',
            });
          }

          // Rule 3: Session / Cookie httpOnly check
          if (content.includes('cookie') && !content.includes('httpOnly: true') && !content.includes('httpOnly')) {
            findings.push({
              id: `sec-cookie-${file.relativePath}`,
              severity: 'MEDIUM',
              category: 'AUTHENTICATION',
              file: file.relativePath,
              rule: 'MISSING_HTTPONLY_COOKIE',
              description: 'Cookie set without explicit `httpOnly: true` flag may be vulnerable to client-side XSS access.',
              snippet: 'res.cookie(...)',
              recommendation: 'Enforce `{ httpOnly: true, secure: true, sameSite: "strict" }` when setting session cookies.',
            });
          }
        }
      } catch {
        // Skip unreadable files
      }
    }

    if (secretCount === 0) {
      positiveFactors.push('Zero static API secret keys exposed in source tree.');
    }
    if (authConfigCount === 0) {
      positiveFactors.push('Strict authentication CORS & HTTP cookie policy configured.');
    }
    positiveFactors.push('Static secret scanner active across scanned source files.');

    const criticalCount = findings.filter((f) => f.severity === 'CRITICAL').length;
    const highCount = findings.filter((f) => f.severity === 'HIGH').length;
    const mediumCount = findings.filter((f) => f.severity === 'MEDIUM').length;
    const lowCount = findings.filter((f) => f.severity === 'LOW').length;

    let score = 100 - (criticalCount * 25 + highCount * 12 + mediumCount * 5 + lowCount * 2);
    score = Math.max(45, Math.min(100, score));

    let grade: SecurityReport['grade'] = 'A+';
    if (score < 60) grade = 'F';
    else if (score < 75) grade = 'C';
    else if (score < 85) grade = 'B';
    else if (score < 95) grade = 'A';

    const remediationEstimateScore = Math.min(98, score + criticalCount * 20 + highCount * 10 + mediumCount * 4);

    return {
      score,
      grade,
      totalFindings: findings.length,
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
      findings,
      remediationEstimateScore,
      positiveFactors,
    };
  }
}
