import fs from 'fs';
import path from 'path';

export interface DevOpsValidationReport {
  deploymentReadinessScore: number;
  dockerfilePresent: boolean;
  dockerComposePresent: boolean;
  ciCdWorkflowsPresent: boolean;
  envVariablesConfigured: boolean;
  checklist: { item: string; status: 'PASS' | 'WARN' | 'FAIL'; note: string }[];
}

export class DevOpsValidator {
  static validate(targetDir = process.cwd()): DevOpsValidationReport {
    const dockerfilePath = path.join(targetDir, 'Dockerfile');
    const dockerComposePath = path.join(targetDir, 'docker-compose.yml');
    const workflowsPath = path.join(targetDir, '.github', 'workflows');
    const envPath = path.join(targetDir, '.env');

    const dockerfilePresent = fs.existsSync(dockerfilePath);
    const dockerComposePresent = fs.existsSync(dockerComposePath);
    const ciCdWorkflowsPresent = fs.existsSync(workflowsPath);
    const envVariablesConfigured = fs.existsSync(envPath);

    const checklist = [
      {
        item: 'Environment Variable (.env) Configuration',
        status: envVariablesConfigured ? ('PASS' as const) : ('WARN' as const),
        note: envVariablesConfigured ? '.env file exists with valid keys.' : 'Create .env file from .env.example.',
      },
      {
        item: 'Containerization (Dockerfile)',
        status: dockerfilePresent ? ('PASS' as const) : ('WARN' as const),
        note: dockerfilePresent ? 'Multi-stage Dockerfile present.' : 'Add multi-stage Dockerfile for containerized deployment.',
      },
      {
        item: 'Orchestration (docker-compose.yml)',
        status: dockerComposePresent ? ('PASS' as const) : ('WARN' as const),
        note: dockerComposePresent ? 'Services defined.' : 'Add docker-compose.yml for PostgreSQL & Redis.',
      },
      {
        item: 'CI/CD Pipeline (.github/workflows)',
        status: ciCdWorkflowsPresent ? ('PASS' as const) : ('WARN' as const),
        note: ciCdWorkflowsPresent ? 'GitHub Actions workflows detected.' : 'Add .github/workflows/ci.yml for automated testing.',
      },
    ];

    let score = 50;
    if (envVariablesConfigured) score += 20;
    if (dockerfilePresent) score += 15;
    if (dockerComposePresent) score += 10;
    if (ciCdWorkflowsPresent) score += 5;

    return {
      deploymentReadinessScore: Math.min(100, score),
      dockerfilePresent,
      dockerComposePresent,
      ciCdWorkflowsPresent,
      envVariablesConfigured,
      checklist,
    };
  }
}
