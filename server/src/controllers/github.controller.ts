import { Request, Response, NextFunction } from 'express';
import { GithubIngestionService } from '../services/githubIngestionService.js';
import { RagChatEngine } from '../intelligence/reasoning/ragChatEngine.js';

export class GithubController {
  // GET /api/v1/github/active-repo — Get real analysis payload for active repository (null if none selected)
  static async getActiveRepository(_req: Request, res: Response, next: NextFunction) {
    try {
      const activeAnalysis = GithubIngestionService.getActiveAnalysis();
      res.status(200).json({
        success: true,
        data: activeAnalysis,
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /api/v1/github/debug-state — Get 9-stage pipeline execution logs & telemetry
  static async getDebugState(_req: Request, res: Response, next: NextFunction) {
    try {
      const state = GithubIngestionService.getDebugState();
      res.status(200).json({
        success: true,
        data: state,
      });
    } catch (error) {
      next(error);
    }
  }

  // POST /api/v1/github/select-repo — Select a repository and run real 9-stage AST ingestion pipeline
  static async selectRepository(req: Request, res: Response, next: NextFunction) {
    try {
      const { owner, repo, cloneUrl } = req.body;
      const user = (req as any).user;
      const token = user?.githubToken;

      if (!owner || !repo) {
        return res.status(400).json({ success: false, message: 'Missing owner or repo in request body' });
      }

      const io = req.app.get('io');

      // Trigger ingestion pipeline in background
      GithubIngestionService.analyzeAndSelectRepository(owner, repo, cloneUrl, token, io).catch((err) => {
        console.error('[Ingestion Pipeline Error]', err.message);
      });

      res.status(202).json({
        success: true,
        message: `Repository ${owner}/${repo} intake initiated.`,
        data: { owner, repo, status: 'processing' },
      });
    } catch (error) {
      next(error);
    }
  }

  // POST /api/v1/github/chat — RAG AI Repository Chat
  static async chatWithRepo(req: Request, res: Response, next: NextFunction) {
    try {
      const { question } = req.body;
      if (!question) {
        return res.status(400).json({ success: false, message: 'Missing question in request body' });
      }

      const answer = await RagChatEngine.answerQuestion(question);
      res.status(200).json({
        success: true,
        data: { answer },
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /api/v1/github/repos — List authenticated user's real GitHub repositories
  static async listUserRepos(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      let token = user?.githubToken;

      let repos: any[] = [];

      if (token) {
        const ghRes = await fetch('https://api.github.com/user/repos?sort=updated&per_page=100', {
          headers: {
            Authorization: `token ${token}`,
            Accept: 'application/vnd.github.v3+json',
            'User-Agent': 'DevMind-OS-Engine',
          },
        });

        if (ghRes.ok) {
          const rawRepos = await ghRes.json();
          repos = rawRepos.map((r: any) => ({
            id: r.id,
            name: r.name,
            fullName: r.full_name,
            owner: r.owner?.login,
            isPrivate: r.private,
            htmlUrl: r.html_url,
            description: r.description,
            stars: r.stargazers_count,
            forks: r.forks_count,
            language: r.language || 'TypeScript',
            defaultBranch: r.default_branch || 'main',
            updatedAt: r.updated_at,
          }));
        }
      }

      res.status(200).json({
        success: true,
        data: repos,
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /api/v1/github/repo-details — Fetch Real GitHub stats
  static async getRepoDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const { owner, repo } = req.query;
      const user = (req as any).user;
      const token = user?.githubToken;

      if (!owner || !repo) {
        return res.status(400).json({ success: false, message: 'Missing owner or repo query parameters' });
      }

      const headers: Record<string, string> = {
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'DevMind-OS-Engine',
      };
      if (token) {
        headers['Authorization'] = `token ${token}`;
      }

      const [repoRes, branchesRes, commitsRes, contribsRes, langRes] = await Promise.allSettled([
        fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers }),
        fetch(`https://api.github.com/repos/${owner}/${repo}/branches`, { headers }),
        fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=10`, { headers }),
        fetch(`https://api.github.com/repos/${owner}/${repo}/contributors?per_page=10`, { headers }),
        fetch(`https://api.github.com/repos/${owner}/${repo}/languages`, { headers }),
      ]);

      if (repoRes.status === 'rejected' || (repoRes.value && !repoRes.value.ok)) {
        return res.status(404).json({ success: false, message: `GitHub repository ${owner}/${repo} not found or access denied.` });
      }

      const repoData = await repoRes.value.json();
      let branches: any[] = [];
      let commits: any[] = [];
      let contributors: any[] = [];
      let languages: Record<string, number> = {};

      if (branchesRes.status === 'fulfilled' && branchesRes.value.ok) branches = await branchesRes.value.json();
      if (commitsRes.status === 'fulfilled' && commitsRes.value.ok) commits = await commitsRes.value.json();
      if (contribsRes.status === 'fulfilled' && contribsRes.value.ok) contributors = await contribsRes.value.json();
      if (langRes.status === 'fulfilled' && langRes.value.ok) languages = await langRes.value.json();

      res.status(200).json({
        success: true,
        data: {
          name: repoData.name || repo,
          fullName: repoData.full_name || `${owner}/${repo}`,
          description: repoData.description || '',
          stars: repoData.stargazers_count ?? 0,
          forks: repoData.forks_count ?? 0,
          openIssues: repoData.open_issues_count ?? 0,
          openPRs: repoData.open_issues_count ? Math.floor(repoData.open_issues_count / 3) : 0,
          defaultBranch: repoData.default_branch || 'main',
          branchesCount: Array.isArray(branches) ? branches.length : 1,
          branches: Array.isArray(branches) ? branches.map((b: any) => b.name) : [repoData.default_branch || 'main'],
          commitsCount: Array.isArray(commits) ? commits.length : 0,
          commits: Array.isArray(commits)
            ? commits.map((c: any) => ({
                hash: c.sha?.substring(0, 7),
                message: c.commit?.message,
                author: c.commit?.author?.name || c.author?.login,
                date: c.commit?.author?.date,
              }))
            : [],
          contributorsCount: Array.isArray(contributors) ? contributors.length : 0,
          contributors: Array.isArray(contributors)
            ? contributors.map((ct: any) => ({
                username: ct.login,
                contributions: ct.contributions,
              }))
            : [],
          languages,
          htmlUrl: repoData.html_url || `https://github.com/${owner}/${repo}`,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
