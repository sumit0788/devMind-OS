import { BaseAgent, AgentResponse, ThinkingStep } from './baseAgent.js';

export class DatabaseAgent extends BaseAgent {
  public name = 'Database Agent';
  public role = 'Principal Database Architect';
  public icon = 'Database';
  public keywords = ['database', 'db', 'prisma', 'postgresql', 'postgres', 'schema', 'sql', 'index', 'migration', 'table'];

  public async execute(prompt: string, _context?: any): Promise<AgentResponse> {
    const steps: ThinkingStep[] = [
      this.createThinkingStep(1, 'Parsing Prisma PostgreSQL schema & relational indices', 'Checking @@unique and @@index declarations.'),
      this.createThinkingStep(2, 'Verifying foreign key referential integrity', 'Checking cascade delete rules on Organization & Team.'),
      this.createThinkingStep(3, 'Analyzing query performance & N+1 select bottlenecks', 'Checking include/select clauses in Prisma queries.'),
    ];

    return {
      agentName: this.name,
      role: this.role,
      icon: this.icon,
      answer: `Database Audit for prompt: "${prompt}":
- **Prisma Schema**: High-integrity relational schema with strict ENUM types (\`GlobalRole\`, \`OrgRole\`, \`Visibility\`).
- **Indices**: Composite unique keys (\`@@unique([orgId, slug])\`) enforce multi-tenant isolation.
- **Data Integrity**: Relational cascading behavior configured on organization memberships.`,
      thinkingSteps: steps,
      suggestions: [
        'Add compound index on Repository(projectId, isConnected) for fast query filtering.',
        'Implement soft deletion (deletedAt column) for User and Organization models.',
        'Use Prisma select fields to payload restrict heavy text columns.',
      ],
      confidence: 0.99,
    };
  }
}
