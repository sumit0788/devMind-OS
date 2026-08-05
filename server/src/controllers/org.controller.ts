import { Request, Response, NextFunction } from 'express';
import { OrgService } from '../services/org.service.js';

export class OrgController {
  static async createOrg(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user.userId;
      const org = await OrgService.createOrg(userId, req.body);
      res.status(201).json({
        success: true,
        message: 'Organization created successfully',
        data: org,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getOrgById(req: Request, res: Response, next: NextFunction) {
    try {
      const org = await OrgService.getOrgById(req.params.orgId);
      res.status(200).json({
        success: true,
        data: org,
      });
    } catch (error) {
      next(error);
    }
  }

  static async listUserOrgs(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user.userId;
      const orgs = await OrgService.listUserOrgs(userId);
      res.status(200).json({
        success: true,
        data: orgs,
      });
    } catch (error) {
      next(error);
    }
  }

  static async inviteMember(req: Request, res: Response, next: NextFunction) {
    try {
      const invitation = await OrgService.inviteMember(req.params.orgId, req.body.email, req.body.role);
      res.status(201).json({
        success: true,
        message: 'Member invited successfully',
        data: invitation,
      });
    } catch (error) {
      next(error);
    }
  }
}
