import { NextFunction, Request, Response } from 'express';
import { activeProject } from '../services/activeProject.js';
import { overviewOf } from '../services/overviewService.js';

export class OverviewController {
  /** GET /api/v1/overview: the report of the open project, or of the sample when there is none. */
  static async getOverview(_req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({ success: true, data: await overviewOf(activeProject()) });
    } catch (error) {
      next(error);
    }
  }
}
