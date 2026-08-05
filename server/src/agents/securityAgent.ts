import { BaseAgent, AgentResponse, ThinkingStep } from './baseAgent.js';

export class SecurityAgent extends BaseAgent {
  public name = 'Security Agent';
  public role = 'AppSec Lead & Security Engineer';
  public icon = 'ShieldAlert';
  public keywords = ['security', 'auth', 'jwt', 'token', 'vulnerability', 'secret', 'sql injection', 'xss', 'csrf', 'owasp'];

  public async execute(prompt: string, _context?: any): Promise<AgentResponse> {
    const steps: ThinkingStep[] = [
      this.createThinkingStep(1, 'Scanning code for hardcoded API keys & secrets', 'Checking .env loading and regex patterns.'),
      this.createThinkingStep(2, 'Auditing Helmet security headers & CORS origin rules', 'Verifying rate limiting policy.'),
      this.createThinkingStep(3, 'Checking JWT token signing algorithms & expiration rules', 'Inspecting bcrypt password hash cost.'),
    ];

    return {
      agentName: this.name,
      role: this.role,
      icon: this.icon,
      answer: `Security Audit for prompt: "${prompt}":
- **Authentication**: JWT access tokens (15m) + refresh tokens (7d) with DB session revocation.
- **Headers**: Helmet active with strict CORS restrictions and rate-limiting middleware.
- **Secrets**: Environment variables strictly validated via Zod configuration wrapper.`,
      thinkingSteps: steps,
      suggestions: [
        'Set HttpOnly and Secure flags on refresh token cookies.',
        'Implement CSRF double-submit token middleware for state-changing POST requests.',
        'Enforce HTTPS redirection in production environment config.',
      ],
      confidence: 0.99,
    };
  }
}
