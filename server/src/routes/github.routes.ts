import { Router } from 'express';
import { GithubController } from '../controllers/github.controller.js';

const router = Router();

// GET /api/v1/github/active-repo — Get real telemetry analysis for active selected repository
router.get('/active-repo', GithubController.getActiveRepository);

// GET /api/v1/github/debug-state — Get 9-stage pipeline execution logs & developer telemetry
router.get('/debug-state', GithubController.getDebugState);

// POST /api/v1/github/select-repo — Select a repository and run full AST ingestion pipeline
router.post('/select-repo', GithubController.selectRepository);

// POST /api/v1/github/chat — RAG AI Repository Chat
router.post('/chat', GithubController.chatWithRepo);

// GET /api/v1/github/repos — List user GitHub repositories
router.get('/repos', GithubController.listUserRepos);

// GET /api/v1/github/repo-details — Real GitHub stats (Stars, Forks, Branches, Commits, Contributors, Languages)
router.get('/repo-details', GithubController.getRepoDetails);

export default router;
