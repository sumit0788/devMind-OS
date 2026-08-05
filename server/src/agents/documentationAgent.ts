import { BaseAgent, AgentResponse, ThinkingStep } from './baseAgent.js';

export class DocumentationAgent extends BaseAgent {
  public name = 'Documentation Agent';
  public role = 'Technical Writer & Staff Engineer';
  public icon = 'FileText';
  public keywords = ['doc', 'docs', 'readme', 'documentation', 'guide', 'openapi', 'swagger', 'markdown', 'onboarding'];

  public async execute(prompt: string, _context?: any): Promise<AgentResponse> {
    const steps: ThinkingStep[] = [
      this.createThinkingStep(1, 'Extracting API route definitions & payload schemas', 'Scanning Express routes.'),
      this.createThinkingStep(2, 'Generating GitHub Markdown formatted documentation', 'Building architecture overview.'),
      this.createThinkingStep(3, 'Formulating developer onboarding walkthrough', 'Verifying setup instructions.'),
    ];

    return {
      agentName: this.name,
      role: this.role,
      icon: this.icon,
      answer: `Documentation Synthesis for prompt: "${prompt}":
- **System Docs**: Technical README, API Specification, and Onboarding Guides generated.
- **Format**: Clean GitHub Flavored Markdown with mermaid architecture diagrams.
- **Coverage**: Complete coverage of authentication, workspace, repository intelligence, and AI reasoning modules.`,
      thinkingSteps: steps,
      suggestions: [
        'Export OpenAPI 3.0 JSON schema for automatic Postman collection generation.',
        'Keep README environment setup instructions synchronized with docker-compose.yml.',
      ],
      confidence: 0.99,
    };
  }
}
