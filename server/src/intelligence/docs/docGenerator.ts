import { RepoSummarizer } from '../summary/repoSummarizer.js';

export interface GeneratedDocumentation {
  readme: string;
  apiDocs: string;
  developerGuide: string;
  onboardingGuide: string;
}

export class DocGenerator {
  static generateDocs(targetDir = process.cwd()): GeneratedDocumentation {
    const summary = RepoSummarizer.summarize(targetDir);

    const readme = `# DevMind OS — Project Documentation

${summary.architectureSummary}

## Tech Stack
${summary.techStack.map((ts) => `- **${ts.category}**: ${ts.value}`).join('\n')}

## Coding Style
${summary.codingStyle}
`;

    const apiDocs = `# OpenAPI & REST API Specification

### Authentication Endpoints
- \`POST /api/v1/auth/register\` — Register new engineer user
- \`POST /api/v1/auth/login\` — Login & receive JWT access + refresh tokens
- \`POST /api/v1/auth/refresh-token\` — Token rotation

### Repository & Intelligence Endpoints
- \`POST /api/v1/intelligence/scan\` — Enqueue repository scan job
- \`GET  /api/v1/reasoning/:repoId/summary\` — Repository Architecture Summary
- \`POST /api/v1/reasoning/ask\` — Repository Q&A Reasoning Engine
- \`POST /api/v1/reasoning/impact\` — Impact Analysis Engine
`;

    const developerGuide = `# Developer Setup & Architecture Guide

## Environment Setup
1. Copy \`.env.example\` to \`.env\`
2. Run PostgreSQL and Redis instances.
3. Install dependencies: \`npm install\`
4. Migrate Prisma schema: \`npx prisma db push\`
5. Start development server: \`npm run dev\`
`;

    const onboardingGuide = `# Engineering Onboarding Guide

Welcome to **DevMind OS**!

### Core Architecture Overview
- **Frontend**: React 18 SPA with Tailwind CSS v4 and Framer Motion.
- **Backend**: Express.js REST API with Prisma ORM and Socket.IO.
- **AI Intelligence**: AST Code Parser + Vector Cosine Similarity Search + Reasoning Engine.
`;

    return {
      readme,
      apiDocs,
      developerGuide,
      onboardingGuide,
    };
  }
}
