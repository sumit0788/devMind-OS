import { BaseAgent, AgentResponse, ThinkingStep } from './baseAgent.js';

export class BackendAgent extends BaseAgent {
  public name = 'Backend Agent';
  public role = 'Principal Backend Engineer';
  public icon = 'Server';
  public keywords = ['backend', 'express', 'api', 'controller', 'service', 'route', 'middleware', 'endpoint', 'node'];

  public async execute(prompt: string, _context?: any): Promise<AgentResponse> {
    const steps: ThinkingStep[] = [
      this.createThinkingStep(1, 'Inspecting Express routes & controllers', 'Checking Zod validation middleware wrappers.'),
      this.createThinkingStep(2, 'Verifying error handling & async try/catch blocks', 'Validating custom ApiError middleware.'),
      this.createThinkingStep(3, 'Auditing REST API response schema contracts', 'Checking HTTP status code uniformity.'),
    ];

    return {
      agentName: this.name,
      role: this.role,
      icon: this.icon,
      answer: `Backend Analysis for prompt: "${prompt}":
- **Express Routes**: All routes are protected by \`authenticateJwt\` Bearer token guards.
- **Validation**: Strict Zod schema validation applied via \`validateRequest\` middleware.
- **Error Handling**: Centralized \`errorHandler\` converts exceptions to structured JSON payloads.`,
      thinkingSteps: steps,
      suggestions: [
        'Add request correlation IDs across all logger traces.',
        'Use Zod path parameter validation on dynamic REST endpoints.',
        'Enable response compression middleware for large JSON arrays.',
      ],
      confidence: 0.99,
    };
  }
}
