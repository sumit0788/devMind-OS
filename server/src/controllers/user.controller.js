import { UserService } from '../services/user.service.js';

export class UserController {
  static async getMe(req, res, next) {
    try {
      const userId = req.user.id;
      const user = await UserService.getUserProfile(userId);
      res.status(200).json({
        success: true,
        data: user,
      });
    } catch (error) {
      next(error);
    }
  }
}
