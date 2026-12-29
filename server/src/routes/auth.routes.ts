import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { registerSchema, loginSchema } from '../validators/auth.validator.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

// Answers say who is signed in, so no cache may keep them.
router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Email/Password
router.post('/register', authLimiter, validateRequest(registerSchema), AuthController.register);
router.post('/login', authLimiter, validateRequest(loginSchema), AuthController.login);

// Session
router.post('/refresh', AuthController.refresh);
router.post('/logout', AuthController.logout);
router.get('/me', AuthController.me);

// Google and GitHub
router.get('/google', AuthController.startOAuth('google'));
router.get('/google/callback', AuthController.finishOAuth('google'));
router.get('/github', AuthController.startOAuth('github'));
router.get('/github/callback', AuthController.finishOAuth('github'));

export default router;
