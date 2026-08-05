import { BaseAgent, AgentResponse, ThinkingStep } from './baseAgent.js';

export class TestingAgent extends BaseAgent {
  public name = 'Testing Agent';
  public role = 'Staff QA & Test Engineer';
  public icon = 'CheckSquare';
  public keywords = ['test', 'testing', 'unit', 'integration', 'vitest', 'jest', 'coverage', 'supertest', 'mock'];

  public async execute(prompt: string, _context?: any): Promise<AgentResponse> {
    const steps: ThinkingStep[] = [
      this.createThinkingStep(1, 'Analyzing code paths for unit test coverage', 'Inspecting auth services & controllers.'),
      this.createThinkingStep(2, 'Synthesizing Supertest API integration specs', 'Generating HTTP request assertions.'),
      this.createThinkingStep(3, 'Formulating mocking strategy for Prisma & Redis', 'Mocking database transactions.'),
    ];

    const sampleTestCode = `import request from 'supertest';
import { app } from '../src/server';

describe('POST /api/v1/auth/login', () => {
  it('should return 400 when email is invalid', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'invalid-email', password: '123' });
    expect(res.status).toBe(400);
  });
});`;

    return {
      agentName: this.name,
      role: this.role,
      icon: this.icon,
      answer: `Test Engineering Plan for prompt: "${prompt}":
- **Unit Testing**: Vitest test suites targeting pure service methods.
- **Integration Testing**: Supertest integration specs for Express REST endpoints.
- **Code Coverage Target**: >85% statement coverage across controller and middleware branches.`,
      thinkingSteps: steps,
      suggestions: [
        'Add automated E2E integration test suite using Playwright for critical UI flows.',
        'Use Prisma Mocking Utilities to isolate unit tests from live PostgreSQL database.',
      ],
      codeSnippets: [
        {
          filename: 'auth.controller.spec.ts',
          code: sampleTestCode,
          language: 'typescript',
        },
      ],
      confidence: 0.98,
    };
  }
}
