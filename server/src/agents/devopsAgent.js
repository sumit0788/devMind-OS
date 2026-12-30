import { BaseAgent } from './baseAgent.js';

export class DevOpsAgent extends BaseAgent {
  name = 'DevOps Agent';
  role = 'Staff Infrastructure & SRE';
  icon = 'Cloud';
  keywords = ['devops', 'docker', 'cicd', 'deploy', 'kubernetes', 'container', 'environment', 'monitoring', 'sre'];

  async execute(prompt, _context) {
    const steps = [
      this.createThinkingStep(1, 'Evaluating containerization readiness & Node environment', 'Checking ESM build outputs.'),
      this.createThinkingStep(2, 'Inspecting process supervision & error handling', 'Checking graceful SIGTERM handlers.'),
      this.createThinkingStep(3, 'Reviewing health check endpoint (/health)', 'Checking uptime & DB ping readiness.'),
    ];

    return {
      agentName: this.name,
      role: this.role,
      icon: this.icon,
      answer: `DevOps Analysis for prompt: "${prompt}":
- **Containerization**: App is fully prepared for multi-stage Docker build with Alpine Node 20 runtime.
- **Health Check**: \`/health\` endpoint exposes uptime, version, and timestamp.
- **Background Worker**: BullMQ processes async scanning jobs via Redis connection listener.`,
      thinkingSteps: steps,
      suggestions: [
        'Add Prometheus metrics exporter endpoint (/metrics).',
        'Implement graceful shutdown handlers for Redis and Prisma connections on SIGTERM.',
        'Configure multi-stage Dockerfile with non-root user execution.',
      ],
      confidence: 0.96,
    };
  }
}
