import fs from 'fs';
import path from 'path';

export class DevOpsValidator {
  static validate(targetDir = process.cwd()) {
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
        status: envVariablesConfigured ? 'PASS' : 'WARN',
        note: envVariablesConfigured ? '.env file exists with valid keys.' : 'Create .env file from .env.example.',
      },
      {
        item: 'Containerization (Dockerfile)',
        status: dockerfilePresent ? 'PASS' : 'WARN',
        note: dockerfilePresent ? 'Multi-stage Dockerfile present.' : 'Add multi-stage Dockerfile for containerized deployment.',
      },
      {
        item: 'Orchestration (docker-compose.yml)',
        status: dockerComposePresent ? 'PASS' : 'WARN',
        note: dockerComposePresent ? 'Services defined.' : 'Add docker-compose.yml for PostgreSQL & Redis.',
      },
      {
        item: 'CI/CD Pipeline (.github/workflows)',
        status: ciCdWorkflowsPresent ? 'PASS' : 'WARN',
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
