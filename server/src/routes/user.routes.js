import { Router } from 'express';
import { UserController } from '../controllers/user.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateJwt);

router.get('/me', UserController.getMe);

export default router;
