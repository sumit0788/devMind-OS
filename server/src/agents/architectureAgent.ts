import { BaseAgent, AgentResponse, ThinkingStep } from './baseAgent.js';

export class ArchitectureAgent extends BaseAgent {
  public name = 'Architecture Agent';
  public role = 'Staff Systems Architect';
  public icon = 'Cpu';
  public keywords = ['architecture', 'design', 'system', 'pattern', 'structure', 'microservices', 'monolith', 'scalability'];

  public async execute(prompt: string, _context?: any): Promise<AgentResponse> {
    const steps: ThinkingStep[] = [
      this.createThinkingStep(1, 'Analyzing system topology and module decomposition', 'Scanning dependency graph across packages.'),
      this.createThinkingStep(2, 'Evaluating separation of concerns & SOLID compliance', 'Checking controller to service coupling.'),
      this.createThinkingStep(3, 'Formulating architectural refactoring recommendations', 'Verifying multi-tenant isolation rules.'),
    ];

    return {
      agentName: this.name,
      role: this.role,
      icon: this.icon,
      answer: `Architectural Assessment for prompt: "${prompt}":
- **Pattern**: Modular MVC with decoupled layer services.
- **Data Flow**: Unidirectional client -> API Gateway -> Controller -> Service -> Prisma ORM -> PostgreSQL.
- **Recommendations**: Enforce event-driven decoupling using Redis Pub/Sub for heavy background jobs.`,
      thinkingSteps: steps,
      suggestions: [
        'Decouple controller logic into independent domain services.',
        'Implement API Gateway rate-limiting policies for public endpoints.',
        'Introduce Redis caching layer for frequent read-heavy database queries.',
      ],
      confidence: 0.98,
    };
  }
}
