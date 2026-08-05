import { Router } from 'express';
import { IntelligenceController } from '../controllers/intelligence.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateJwt);

router.post('/scan', IntelligenceController.triggerScan);
router.get('/:repoId/stats', IntelligenceController.getStats);
router.get('/ast/parse', IntelligenceController.getAstSymbols);
router.get('/architecture/graph', IntelligenceController.getArchitecture);
router.get('/radar/report', IntelligenceController.getAIRadar);

export default router;
