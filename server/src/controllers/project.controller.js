import { ProjectService } from '../services/project.service.js';

export class ProjectController {
  static async createProject(req, res, next) {
    try {
      const project = await ProjectService.createProject(req.body);
      res.status(201).json({
        success: true,
        message: 'Project created successfully',
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getProjectById(req, res, next) {
    try {
      const project = await ProjectService.getProjectById(req.params.projectId);
      res.status(200).json({
        success: true,
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  static async listProjectsByOrg(req, res, next) {
    try {
      const projects = await ProjectService.listProjectsByOrg(req.params.orgId);
      res.status(200).json({
        success: true,
        data: projects,
      });
    } catch (error) {
      next(error);
    }
  }
}
