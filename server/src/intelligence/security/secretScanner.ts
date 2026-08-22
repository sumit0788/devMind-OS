import fs from 'fs';
import path from 'path';

export interface SecurityVulnerability {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  file: string;
  line: number;
  rule: string;
  description: string;
  snippet: string;
}

export class SecretScanner {
  private static rules = [
    {
      id: 'SEC-001',
      name: 'Hardcoded AWS Access Key',
      severity: 'CRITICAL' as const,
      pattern: /(?:A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}/i,
      description: 'Hardcoded AWS Access Key detected in source code.',
    },
    {
      id: 'SEC-002',
      name: 'Hardcoded Private Key',
      severity: 'CRITICAL' as const,
      pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/i,
      description: 'RSA, EC, or SSH Private Key embedded directly in source file.',
    },
    {
      id: 'SEC-003',
      name: 'Hardcoded GitHub Personal Access Token',
      severity: 'CRITICAL' as const,
      pattern: /(?:ghp_[a-zA-Z0-9]{36}|github_pat_[a-zA-Z0-9]{22}_[a-zA-Z0-9]{59})/i,
      description: 'GitHub Personal Access Token or OAuth Secret detected in source code.',
    },
    {
      id: 'SEC-004',
      name: 'Hardcoded OpenAI / AI API Key',
      severity: 'HIGH' as const,
      pattern: /sk-[a-zA-Z0-9]{32,}/i,
      description: 'OpenAI API Secret Key found directly in code file.',
    },
    {
      id: 'SEC-005',
      name: 'Hardcoded API Key / Secret Token',
      severity: 'HIGH' as const,
      pattern: /(?:secret|api_key|apikey|jwt_secret|auth_token|firebase_key)\s*[:=]\s*["']([^"']{8,})["']/i,
      description: 'Hardcoded API key, Firebase key, or JWT secret assignment found.',
    },
    {
      id: 'SEC-006',
      name: 'Unsafe Code Execution (eval/exec/child_process)',
      severity: 'HIGH' as const,
      pattern: /\b(?:eval|child_process\.exec|os\.system)\s*\(/i,
      description: 'Unsafe eval(), exec(), or os.system() command execution detected.',
    },
    {
      id: 'SEC-007',
      name: 'Potential SQL Injection Risk',
      severity: 'MEDIUM' as const,
      pattern: /SELECT\s+.*\s+FROM\s+.*(?:\+|\$\{)/i,
      description: 'Dynamic SQL query string concatenation detected.',
    },
    {
      id: 'SEC-008',
      name: 'Unsafe Inner HTML Injection (XSS)',
      severity: 'MEDIUM' as const,
      pattern: /dangerouslySetInnerHTML\s*=\s*\{\s*__html\s*:/i,
      description: 'React dangerouslySetInnerHTML cross-site scripting risk found.',
    },
    {
      id: 'SEC-009',
      name: 'Unsafe File Permission (chmod 777)',
      severity: 'LOW' as const,
      pattern: /chmod\s+(?:777|0777)/i,
      description: 'Overly permissive file permissions (chmod 777) detected.',
    },
  ];

  static scanDirectory(files: { absolutePath: string; relativePath: string }[]): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    for (const file of files) {
      if (
        file.relativePath.includes('node_modules') ||
        file.relativePath.includes('.git') ||
        file.relativePath.endsWith('.map') ||
        file.relativePath.endsWith('.png') ||
        file.relativePath.endsWith('.jpg') ||
        file.relativePath.endsWith('.ico')
      ) {
        continue;
      }

      try {
        const content = fs.readFileSync(file.absolutePath, 'utf-8');
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          const lineText = lines[i];
          if (!lineText || lineText.trim().length === 0) continue;

          for (const rule of this.rules) {
            if (rule.pattern.test(lineText)) {
              vulnerabilities.push({
                id: `${rule.id}-${vulnerabilities.length + 1}`,
                severity: rule.severity,
                file: file.relativePath,
                line: i + 1,
                rule: rule.name,
                description: rule.description,
                snippet: lineText.trim().substring(0, 100),
              });
            }
          }
        }
      } catch (err) {
        // ignore unreadable files
      }
    }

    return vulnerabilities;
  }
}
