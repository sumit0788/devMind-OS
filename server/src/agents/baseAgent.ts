export interface ThinkingStep {
  step: number;
  agentName: string;
  action: string;
  details?: string;
  timestamp: string;
}

export interface AgentResponse {
  agentName: string;
  role: string;
  icon: string;
  answer: string;
  thinkingSteps: ThinkingStep[];
  suggestions: string[];
  codeSnippets?: { filename: string; code: string; language: string }[];
  confidence: number;
}

export abstract class BaseAgent {
  public abstract name: string;
  public abstract role: string;
  public abstract icon: string;
  public abstract keywords: string[];

  public abstract execute(prompt: string, context?: any): Promise<AgentResponse>;

  protected createThinkingStep(stepNumber: number, action: string, details?: string): ThinkingStep {
    return {
      step: stepNumber,
      agentName: this.name,
      action,
      details,
      timestamp: new Date().toISOString(),
    };
  }
}
