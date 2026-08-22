export type QuestionIntent =
  | 'GREETING'
  | 'SCORE_EXPLANATION'
  | 'REPOSITORY_IMPROVEMENT'
  | 'AUTHENTICATION_TRACE'
  | 'MOST_RISKY_FILE'
  | 'SECURITY_INVESTIGATION'
  | 'CHANGE_IMPACT'
  | 'ARCHITECTURE_EXPLANATION'
  | 'CODE_QUALITY'
  | 'TESTING'
  | 'PREDICTIVE_HOTSPOTS'
  | 'REPOSITORY_OVERVIEW'
  | 'REFACTORING'
  | 'GENERAL';

export type DepthLevel = 'QUICK' | 'NORMAL' | 'DEEP' | 'EXPERT';

export interface IntentClassification {
  intent: QuestionIntent;
  confidence: number;
  depthLevel: DepthLevel;
  extractedTarget?: string;
  keywords: string[];
}

export class IntentDetector {
  static classify(question: string): IntentClassification {
    const q = question.toLowerCase().trim();

    // 0. GREETING & CASUAL CONVERSATION
    const greetingRegex = /^(hi|hello|hey|greetings|good\s+(morning|afternoon|evening)|howdy|sup|who\s+are\s+you|how\s+are\s+you|hi\s+how\s+are\s+you)(\s|\!|\.|\?)*$/i;
    if (greetingRegex.test(q) || q === 'hi' || q === 'hello' || q === 'hey' || q.includes('how are you')) {
      return {
        intent: 'GREETING',
        confidence: 0.99,
        depthLevel: 'QUICK',
        keywords: ['greeting', 'casual'],
      };
    }

    // 0.5. SCORE EXPLANATION
    if (
      q.includes('why is maintainability') ||
      q.includes('why is the score') ||
      q.includes('why is health score') ||
      q.includes('why maintainability') ||
      q.includes('explain maintainability') ||
      q.includes('maintainability score') ||
      (q.includes('why') && (q.includes('87') || q.includes('score') || q.includes('grade')))
    ) {
      return {
        intent: 'SCORE_EXPLANATION',
        confidence: 0.97,
        depthLevel: 'DEEP',
        keywords: ['score_explanation', 'maintainability', 'metrics'],
      };
    }

    // 1. DEPTH LEVEL DETECTION
    let depthLevel: DepthLevel = 'NORMAL';

    if (
      q.includes('explain everything') ||
      q.includes('give me everything') ||
      q.includes('explain this project in depth') ||
      q.includes("don't leave anything") ||
      q.includes('dont leave anything') ||
      q.includes('complete explanation') ||
      q.includes('complete technical walkthrough') ||
      q.includes('expert mode')
    ) {
      depthLevel = 'EXPERT';
    } else if (
      q.includes('explain deeply') ||
      q.includes('explain in detail') ||
      q.includes('teach me') ||
      q.includes('walk me through') ||
      q.includes('how does this work') ||
      q.includes('deep dive') ||
      q.includes('detailed explanation')
    ) {
      depthLevel = 'DEEP';
    } else if (
      q.length < 25 &&
      (q.startsWith('what is') || q.startsWith('who is') || q.startsWith('where is') || q.startsWith('is there'))
    ) {
      depthLevel = 'QUICK';
    }

    // 2. CHANGE_IMPACT
    if (
      q.includes('what happens if') ||
      q.includes('what breaks') ||
      q.includes('impact of') ||
      q.includes('if i change') ||
      q.includes('if i modify') ||
      q.includes('if i remove') ||
      q.includes('if i delete') ||
      q.includes('blast radius')
    ) {
      let extractedTarget: string | undefined;
      const targetMatch = q.match(/(?:change|modify|remove|delete|if)\s+([a-zA-Z0-9_\-/\.]+)/i);
      if (targetMatch && targetMatch[1]) {
        extractedTarget = targetMatch[1];
      }

      return {
        intent: 'CHANGE_IMPACT',
        confidence: 0.96,
        depthLevel: depthLevel === 'NORMAL' ? 'DEEP' : depthLevel,
        extractedTarget,
        keywords: ['change_impact', 'blast_radius', 'ripple_effect'],
      };
    }

    // 3. REPOSITORY_IMPROVEMENT / WHAT IS WRONG
    if (
      q.includes('how can i improve') ||
      q.includes('what is wrong with') ||
      q.includes("what's wrong with") ||
      q.includes('complete technical analysis') ||
      q.includes('biggest architectural problems') ||
      q.includes('three biggest') ||
      q.includes('concrete refactoring plan') ||
      q.includes('how can i increase the repository health score') ||
      q.includes('reach 95')
    ) {
      return {
        intent: 'REPOSITORY_IMPROVEMENT',
        confidence: 0.95,
        depthLevel: depthLevel === 'NORMAL' ? 'DEEP' : depthLevel,
        keywords: ['repository_improvement', 'technical_analysis', 'refactoring_plan'],
      };
    }

    // 4. MOST RISKY FILE / HIGHLY COUPLED
    if (
      q.includes('biggest risk') ||
      q.includes('most dangerous') ||
      q.includes('risky file') ||
      q.includes('most tightly coupled') ||
      q.includes('maintenance problems') ||
      q.includes('future bugs') ||
      q.includes('predictive') ||
      q.includes('hotspot')
    ) {
      return {
        intent: 'MOST_RISKY_FILE',
        confidence: 0.94,
        depthLevel: depthLevel === 'NORMAL' ? 'DEEP' : depthLevel,
        keywords: ['most_risky_file', 'coupling', 'complexity_hotspot'],
      };
    }

    // 5. AUTHENTICATION TRACE
    if (
      q.includes('auth') ||
      q.includes('login') ||
      q.includes('passport') ||
      q.includes('jwt') ||
      q.includes('oauth') ||
      q.includes('session') ||
      q.includes('token')
    ) {
      return {
        intent: 'AUTHENTICATION_TRACE',
        confidence: 0.95,
        depthLevel: depthLevel === 'NORMAL' ? 'DEEP' : depthLevel,
        keywords: ['authentication_trace', 'jwt', 'passport', 'auth_flow'],
      };
    }

    // 6. SECURITY INVESTIGATION
    if (
      q.includes('security') ||
      q.includes('vulnerability') ||
      q.includes('secret') ||
      q.includes('leak') ||
      q.includes('cors') ||
      q.includes('owasp') ||
      q.includes('weakness')
    ) {
      return {
        intent: 'SECURITY_INVESTIGATION',
        confidence: 0.94,
        depthLevel: depthLevel === 'NORMAL' ? 'DEEP' : depthLevel,
        keywords: ['security_investigation', 'vulnerabilities', 'secrets'],
      };
    }

    // 7. ARCHITECTURE EXPLANATION
    if (
      q.includes('architecture') ||
      q.includes('pattern') ||
      q.includes('layer') ||
      q.includes('structure') ||
      q.includes('component') ||
      q.includes('service') ||
      q.includes('controller')
    ) {
      return {
        intent: 'ARCHITECTURE_EXPLANATION',
        confidence: 0.92,
        depthLevel: depthLevel === 'NORMAL' ? 'DEEP' : depthLevel,
        keywords: ['architecture_explanation', 'layers', 'components'],
      };
    }

    // 8. REPOSITORY OVERVIEW
    if (
      q.includes('what does this') ||
      q.includes('overview') ||
      q.includes('explain this repo') ||
      q.includes('purpose') ||
      q.includes('about') ||
      q.includes('summary')
    ) {
      return {
        intent: 'REPOSITORY_OVERVIEW',
        confidence: 0.9,
        depthLevel,
        keywords: ['overview', 'summary', 'purpose'],
      };
    }

    return {
      intent: 'GENERAL',
      confidence: 0.75,
      depthLevel,
      keywords: ['general'],
    };
  }
}
