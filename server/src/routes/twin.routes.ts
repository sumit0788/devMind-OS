import { Router } from 'express';
import { TwinController } from '../controllers/twin.controller.js';
import { optionalAuthenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/graph', TwinController.getGraph);
router.get('/file-content', TwinController.getFileContent);
router.post('/simulate', optionalAuthenticateJwt, TwinController.simulateChange);
router.post('/generate-fix', optionalAuthenticateJwt, TwinController.generateFix);
router.post('/apply-fix', optionalAuthenticateJwt, TwinController.applyFix);

export default router;
