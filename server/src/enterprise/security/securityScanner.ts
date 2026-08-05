import fs from 'fs';
import path from 'path';
import { RepoScanner, ScannedFile } from '../../intelligence/scanner/repoScanner.js';

export interface SecurityVulnerability {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'SECRET_LEAK' | 'SQL_INJECTION' | 'XSS' | 'CSRF' | 'UNSAFE_DEPENDENCY' | 'JWT_WEAKNESS';
  title: string;
  filePath: string;
  line?: number;
  snippet?: string;
  remediation: string;
}

export interface SecurityReport {
  score: number;
  totalVulnerabilities: number;
  summary: { critical: number; high: number; medium: number; low: number };
  vulnerabilities: SecurityVulnerability[];
}

export class SecurityScanner {
  private static SECRET_REGEXES = [
    { name: 'AWS Access Key', regex: /AKIA[0-9A-Z]{16}/g, severity: 'CRITICAL' as const },
    { name: 'Generic Secret Key', regex: /secret[_\-]?key\s*=\s*['"][A-Za-z0-9+/=]{16,}['"]/gi, severity: 'HIGH' as const },
    { name: 'Hardcoded Bearer Token', regex: /bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_=]*/gi, severity: 'CRITICAL' as const },
    { name: 'Stripe API Key', regex: /sk_live_[0-9a-zA-Z]{24}/g, severity: 'CRITICAL' as const },
    { name: 'GitHub OAuth Secret', regex: /ghp_[0-9a-zA-Z]{36}/g, severity: 'CRITICAL' as const },
  ];

  static scan(targetDir = process.cwd()): SecurityReport {
    const scan = RepoScanner.scanDirectory(targetDir);
    const vulnerabilities: SecurityVulnerability[] = [];

    const summary = { critical: 0, high: 0, medium: 0, low: 0 };

    for (const file of scan.files.slice(0, 50)) {
      if (!fs.existsSync(file.absolutePath)) continue;

      try {
        const content = fs.readFileSync(file.absolutePath, 'utf8');
        const lines = content.split('\n');

        // 1. Secret & Key Scanning
        for (const secretRule of this.SECRET_REGEXES) {
          const matches = content.match(secretRule.regex);
          if (matches) {
            vulnerabilities.push({
              id: `vuln_sec_${vulnerabilities.length + 1}`,
              severity: secretRule.severity,
              category: 'SECRET_LEAK',
              title: `Exposed ${secretRule.name} detected`,
              filePath: file.relativePath,
              snippet: matches[0].substring(0, 30) + '...',
              remediation: 'Move sensitive credentials to environment variables (.env) and load via process.env.',
            });
            if (secretRule.severity === 'CRITICAL') summary.critical++;
            else summary.high++;
          }
        }

        // 2. SQL Injection Check
        if (content.includes('SELECT * FROM') && content.includes('${')) {
          vulnerabilities.push({
            id: `vuln_sqli_${vulnerabilities.length + 1}`,
            severity: 'HIGH',
            category: 'SQL_INJECTION',
            title: 'Potential Raw SQL String Interpolation Injection',
            filePath: file.relativePath,
            remediation: 'Use parameterized queries or Prisma ORM boundary methods.',
          });
          summary.high++;
        }

        // 3. XSS Check
        if (content.includes('dangerouslySetInnerHTML')) {
          vulnerabilities.push({
            id: `vuln_xss_${vulnerabilities.length + 1}`,
            severity: 'MEDIUM',
            category: 'XSS',
            title: 'Use of dangerouslySetInnerHTML',
            filePath: file.relativePath,
            remediation: 'Sanitize user HTML inputs using DOMPurify before rendering.',
          });
          summary.medium++;
        }
      } catch (e) {}
    }

    const totalVulnerabilities = vulnerabilities.length;
    const score = Math.max(0, 100 - summary.critical * 25 - summary.high * 10 - summary.medium * 5);

    return {
      score,
      totalVulnerabilities,
      summary,
      vulnerabilities,
    };
  }
}
