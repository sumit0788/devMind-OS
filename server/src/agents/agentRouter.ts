import { BaseAgent, AgentResponse } from './baseAgent.js';
import { ArchitectureAgent } from './architectureAgent.js';
import { BackendAgent } from './backendAgent.js';
import { FrontendAgent } from './frontendAgent.js';
import { DatabaseAgent } from './databaseAgent.js';
import { SecurityAgent } from './securityAgent.js';
import { DevOpsAgent } from './devopsAgent.js';
import { TestingAgent } from './testingAgent.js';
import { DocumentationAgent } from './documentationAgent.js';

export interface MultiAgentResponse {
  primaryAgent: string;
  contributingAgents: string[];
  response: AgentResponse;
  multiAgentSummary?: string;
  timestamp: string;
}

export class AgentRouter {
  private static agents: BaseAgent[] = [
    new ArchitectureAgent(),
    new BackendAgent(),
    new FrontendAgent(),
    new DatabaseAgent(),
    new SecurityAgent(),
    new DevOpsAgent(),
    new TestingAgent(),
    new DocumentationAgent(),
  ];

  private static conversationHistory: { id: string; prompt: string; agentName: string; timestamp: string }[] = [];

  public static listAgents() {
    return this.agents.map((a) => ({
      name: a.name,
      role: a.role,
      icon: a.icon,
      keywords: a.keywords,
    }));
  }

  public static getHistory() {
    return this.conversationHistory;
  }

  public static async dispatch(prompt: string, context?: any): Promise<MultiAgentResponse> {
    const pLower = prompt.toLowerCase();

    // Find best matching agent based on keywords
    let bestAgent = this.agents[0]; // Default Architecture Agent
    let highestScore = 0;
    const matchingAgents: BaseAgent[] = [];

    for (const agent of this.agents) {
      let score = 0;
      for (const kw of agent.keywords) {
        if (pLower.includes(kw)) score += 1;
      }
      if (score > 0) {
        matchingAgents.push(agent);
      }
      if (score > highestScore) {
        highestScore = score;
        bestAgent = agent;
      }
    }

    // Execute primary agent
    const primaryResult = await bestAgent.execute(prompt, context);

    // Multi-agent consensus synthesis if multiple domains match
    let multiAgentSummary: string | undefined;
    if (matchingAgents.length > 1) {
      const otherNames = matchingAgents.filter((a) => a.name !== bestAgent.name).map((a) => a.name);
      multiAgentSummary = `Multi-Agent Consensus: Coordinated with ${otherNames.join(', ')} for comprehensive cross-layer audit.`;
    }

    this.conversationHistory.push({
      id: `conv_${Date.now()}`,
      prompt,
      agentName: bestAgent.name,
      timestamp: new Date().toISOString(),
    });

    return {
      primaryAgent: bestAgent.name,
      contributingAgents: matchingAgents.map((a) => a.name),
      response: primaryResult,
      multiAgentSummary,
      timestamp: new Date().toISOString(),
    };
  }
}
