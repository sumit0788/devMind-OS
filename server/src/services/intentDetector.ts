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

    // 0. GREETING & CASUAL CONVERSATION (the whole message, so "how are you storing tokens" is a real question)
    const smallTalk =
      /^(?:(?:h+i+|h+e+y+|hell+o+|yo+|hola|namaste|hii+|sup|howdy|greetings|good\s+(?:morning|afternoon|evening|night)|there|devmind|bro|sir|everyone|how\s+are\s+(?:you|u)(?:\s+doing)?(?:\s+today)?|how(?:'s|\s+is)\s+it\s+going|what'?s\s+up|who\s+are\s+(?:you|u)|what\s+can\s+(?:you|u)\s+do|kaise\s+ho|kya\s+haal\s+hai|thanks?|thank\s+(?:you|u)|thx|ty|so\s+much|a\s+lot|ok(?:ay)?|cool|great|nice|awesome|perfect|got\s+it|bye+|good\s?bye|see\s+(?:you|ya))[\s!.,?:)]*)+$/i;
    if (smallTalk.test(q)) {
      return {
        intent: 'GREETING',
        confidence: 0.99,
        depthLevel: 'QUICK',
        keywords: ['greeting', 'casual'],
      };
    }

    // 0.5 Extract target file/entity if user query names a specific file
    let extractedTarget: string | undefined;
    const fileExtMatch = q.match(/([a-zA-Z0-9_\-/\.]+\.(ts|js|tsx|jsx|json|prisma|md|py|go|java|rs))/i);
    const wordTargetMatch = q.match(/(?:explain|about|depends on|what depends on|show|file|change|modify|remove|delete)\s+([a-zA-Z0-9_\-/\.]+)/i);

    if (fileExtMatch && fileExtMatch[1]) {
      extractedTarget = fileExtMatch[1];
    } else if (wordTargetMatch && wordTargetMatch[1] && wordTargetMatch[1].length > 3 && !['this', 'the', 'project', 'code', 'repo', 'architecture'].includes(wordTargetMatch[1])) {
      extractedTarget = wordTargetMatch[1];
    }

    // SCORE EXPLANATION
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
        extractedTarget,
        keywords: ['score_explanation', 'maintainability', 'metrics'],
      };
    }

    // DEPTH LEVEL DETECTION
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
      q.includes('detailed explanation') ||
      extractedTarget !== undefined
    ) {
      depthLevel = 'DEEP';
    } else if (
      q.length < 25 &&
      (q.startsWith('what is') || q.startsWith('who is') || q.startsWith('where is') || q.startsWith('is there'))
    ) {
      depthLevel = 'QUICK';
    }

    // CHANGE_IMPACT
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
      return {
        intent: 'CHANGE_IMPACT',
        confidence: 0.96,
        depthLevel: depthLevel === 'NORMAL' ? 'DEEP' : depthLevel,
        extractedTarget,
        keywords: ['change_impact', 'blast_radius', 'ripple_effect'],
      };
    }

    // REPOSITORY_IMPROVEMENT / WHAT IS WRONG
    if (
      /\b(?:biggest|main|worst|major|key|critical|top|any|what|which|are there)\b.*\b(?:problems?|issues?|weakness(?:es)?|flaws?|bugs?|code smells?|tech(?:nical)? debt)\b/.test(q) ||
      /\b(?:improve|review|make|clean up)\b.*\b(?:codebase|repo(?:sitory)?|project|code)\b/.test(q) ||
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
        extractedTarget,
        keywords: ['repository_improvement', 'technical_analysis', 'refactoring_plan'],
      };
    }

    // MOST RISKY FILE / HIGHLY COUPLED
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
        extractedTarget,
        keywords: ['most_risky_file', 'coupling', 'complexity_hotspot'],
      };
    }

    // AUTHENTICATION TRACE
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
        extractedTarget,
        keywords: ['authentication_trace', 'jwt', 'passport', 'auth_flow'],
      };
    }

    // SECURITY INVESTIGATION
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
        extractedTarget,
        keywords: ['security_investigation', 'vulnerabilities', 'secrets'],
      };
    }

    // TESTING
    if (
      q.includes('test') ||
      q.includes('testing') ||
      q.includes('regression') ||
      q.includes('coverage') ||
      q.includes('what should i test') ||
      q.includes('which tests')
    ) {
      return {
        intent: 'TESTING',
        confidence: 0.93,
        depthLevel: depthLevel === 'NORMAL' ? 'NORMAL' : depthLevel,
        extractedTarget,
        keywords: ['testing', 'regression', 'coverage'],
      };
    }

    // REFACTORING / SAFE IMPLEMENTATION
    if (
      q.includes('refactor') ||
      q.includes('decouple') ||
      q.includes('safest way') ||
      q.includes('safe way') ||
      q.includes('implement') ||
      q.includes('without breaking')
    ) {
      return {
        intent: 'REFACTORING',
        confidence: 0.91,
        depthLevel: depthLevel === 'NORMAL' ? 'NORMAL' : depthLevel,
        extractedTarget,
        keywords: ['refactoring', 'safe_implementation', 'contracts'],
      };
    }

    // CODE QUALITY
    if (
      q.includes('code quality') ||
      q.includes('complexity') ||
      q.includes('dead code') ||
      q.includes('duplicate') ||
      q.includes('maintainable') ||
      q.includes('performance')
    ) {
      return {
        intent: 'CODE_QUALITY',
        confidence: 0.9,
        depthLevel: depthLevel === 'NORMAL' ? 'NORMAL' : depthLevel,
        extractedTarget,
        keywords: ['code_quality', 'complexity', 'maintainability'],
      };
    }

    // ARCHITECTURE EXPLANATION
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
        extractedTarget,
        keywords: ['architecture_explanation', 'layers', 'components'],
      };
    }

    // REPOSITORY OVERVIEW
    if (
      q.includes('what does this') ||
      q.includes('how does this work') ||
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
        extractedTarget,
        keywords: ['overview', 'summary', 'purpose'],
      };
    }

    return {
      intent: 'GENERAL',
      confidence: 0.75,
      depthLevel,
      extractedTarget,
      keywords: ['general'],
    };
  }
}
