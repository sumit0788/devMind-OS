import { Router } from 'express';
import { TwinController } from '../controllers/twin.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateJwt);

router.post('/impact', TwinController.analyzeImpact);
router.post('/simulate', TwinController.simulateChange);
router.get('/:repoId/graph', TwinController.getGraph);
router.post('/report', TwinController.generateReport);

export default router;
