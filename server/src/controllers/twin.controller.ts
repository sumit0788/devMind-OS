import { Request, Response, NextFunction } from 'express';
import { ImpactAnalyzer } from '../twin/impactAnalyzer.js';
import { ChangeSimulator, SimulationRequest } from '../twin/changeSimulator.js';
import { RiskEngine } from '../twin/riskEngine.js';
import { RecommendationEngine } from '../twin/recommendationEngine.js';
import { TwinGraphGenerator } from '../twin/twinGraph.js';
import { TimelineEngine } from '../twin/timelineEngine.js';
import { TwinReportGenerator } from '../twin/twinReport.js';
import { ApiError } from '../middleware/error.middleware.js';

export class TwinController {
  static async analyzeImpact(req: Request, res: Response, next: NextFunction) {
    try {
      const { targetId, targetType } = req.body;
      if (!targetId) {
        throw new ApiError(400, 'Bad Request: targetId parameter is required');
      }

      const impact = ImpactAnalyzer.analyzeTarget(targetId, targetType || 'file', process.cwd());

      res.status(200).json({
        success: true,
        data: impact,
      });
    } catch (error) {
      next(error);
    }
  }

  static async simulateChange(req: Request, res: Response, next: NextFunction) {
    try {
      const { action, target, parameters } = req.body as SimulationRequest;
      if (!action || !target) {
        throw new ApiError(400, 'Bad Request: action and target parameters are required');
      }

      const simResult = ChangeSimulator.simulateChange({ action, target, parameters });
      const impact = ImpactAnalyzer.analyzeTarget(target, 'file', process.cwd());
      const risk = RiskEngine.evaluateRisk(action, impact);
      const recommendations = RecommendationEngine.generateRecommendation(action, target, impact, risk);
      const timeline = TimelineEngine.buildTimeline(target, action);

      res.status(200).json({
        success: true,
        data: {
          simulation: simResult,
          impact,
          risk,
          recommendations,
          timeline,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async getGraph(_req: Request, res: Response, next: NextFunction) {
    try {
      const graph = TwinGraphGenerator.generateGraph(process.cwd());
      res.status(200).json({
        success: true,
        data: graph,
      });
    } catch (error) {
      next(error);
    }
  }

  static async generateReport(req: Request, res: Response, next: NextFunction) {
    try {
      const { target, action } = req.body;
      const targetName = target || 'src/App.tsx';
      const actionName = action || 'DELETE_FILE';

      const impact = ImpactAnalyzer.analyzeTarget(targetName, 'file', process.cwd());
      const risk = RiskEngine.evaluateRisk(actionName, impact);
      const recommendations = RecommendationEngine.generateRecommendation(actionName, targetName, impact, risk);
      const timeline = TimelineEngine.buildTimeline(targetName, actionName);

      const report = TwinReportGenerator.generateReport(targetName, actionName, impact, risk, recommendations, timeline);

      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (error) {
      next(error);
    }
  }
}
