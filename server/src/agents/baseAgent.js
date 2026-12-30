export class BaseAgent {
  createThinkingStep(stepNumber, action, details) {
    return {
      step: stepNumber,
      agentName: this.name,
      action,
      details,
      timestamp: new Date().toISOString(),
    };
  }
}
