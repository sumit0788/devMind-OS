import { Request, Response, NextFunction } from 'express';
import { AgentRouter } from '../agents/agentRouter.js';
import { ApiError } from '../middleware/error.middleware.js';

export class AgentsController {
  static async dispatchPrompt(req: Request, res: Response, next: NextFunction) {
    try {
      const { prompt, context } = req.body;
      if (!prompt) {
        throw new ApiError(400, 'Bad Request: prompt parameter is required');
      }

      const result = await AgentRouter.dispatch(prompt, context);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async listAgents(_req: Request, res: Response, next: NextFunction) {
    try {
      const agents = AgentRouter.listAgents();
      res.status(200).json({
        success: true,
        data: agents,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getHistory(_req: Request, res: Response, next: NextFunction) {
    try {
      const history = AgentRouter.getHistory();
      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (error) {
      next(error);
    }
  }
}
