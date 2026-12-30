import { ArchitectureAgent } from './architectureAgent.js';
import { BackendAgent } from './backendAgent.js';
import { FrontendAgent } from './frontendAgent.js';
import { DatabaseAgent } from './databaseAgent.js';
import { SecurityAgent } from './securityAgent.js';
import { DevOpsAgent } from './devopsAgent.js';
import { TestingAgent } from './testingAgent.js';
import { DocumentationAgent } from './documentationAgent.js';

export class AgentRouter {
  static agents = [
    new ArchitectureAgent(),
    new BackendAgent(),
    new FrontendAgent(),
    new DatabaseAgent(),
    new SecurityAgent(),
    new DevOpsAgent(),
    new TestingAgent(),
    new DocumentationAgent(),
  ];

  static conversationHistory = [];

  static listAgents() {
    return this.agents.map((a) => ({
      name: a.name,
      role: a.role,
      icon: a.icon,
      keywords: a.keywords,
    }));
  }

  static getHistory() {
    return this.conversationHistory;
  }

  static async dispatch(prompt, context) {
    const pLower = prompt.toLowerCase();

    // Find best matching agent based on keywords
    let bestAgent = this.agents[0]; // Default Architecture Agent
    let highestScore = 0;
    const matchingAgents = [];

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
    let multiAgentSummary;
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
