import { Router } from 'express';
import { IntelligenceController } from '../controllers/intelligence.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/scan', authenticateJwt, IntelligenceController.triggerScan);
router.get('/report', IntelligenceController.generateReport);
router.get('/stats', IntelligenceController.getStats);
router.get('/:repoId/stats', IntelligenceController.getStats);
router.get('/ast/parse', IntelligenceController.getAstSymbols);
router.get('/architecture/graph', IntelligenceController.getArchitecture);
router.get('/radar/report', IntelligenceController.getAIRadar);

router.get('/maintainability-why', IntelligenceController.getMaintainabilityWhy);
router.get('/security-why', IntelligenceController.getSecurityWhy);
router.get('/testing-why', IntelligenceController.getTestingWhy);
router.get('/dependency-why', IntelligenceController.getDependencyWhy);
router.get('/architecture-why', IntelligenceController.getArchitectureWhy);
router.get('/priority-queue', IntelligenceController.getPriorityQueue);
router.get('/file-inspection', IntelligenceController.getFileInspection);

export default router;
