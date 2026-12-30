import { RepoService } from '../services/repo.service.js';

export class RepoController {
  static async connectRepo(req, res, next) {
    try {
      const repo = await RepoService.connectRepo(req.body);
      res.status(201).json({
        success: true,
        message: 'Repository connected successfully',
        data: repo,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getRepoById(req, res, next) {
    try {
      const repo = await RepoService.getRepoById(req.params.repoId);
      res.status(200).json({
        success: true,
        data: repo,
      });
    } catch (error) {
      next(error);
    }
  }

  static async listReposByProject(req, res, next) {
    try {
      const repos = await RepoService.listReposByProject(req.params.projectId);
      res.status(200).json({
        success: true,
        data: repos,
      });
    } catch (error) {
      next(error);
    }
  }
}
