import { Router } from 'express';
import { EnterpriseController } from '../controllers/enterprise.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateJwt);

router.get('/:repoId/security', EnterpriseController.getSecurityReport);
router.get('/:repoId/quality', EnterpriseController.getQualityReport);
router.get('/:repoId/performance', EnterpriseController.getPerformanceReport);
router.get('/:repoId/devops', EnterpriseController.getDevOpsReport);
router.get('/monitoring/status', EnterpriseController.getMonitoringStatus);
router.post('/refactor/suggest', EnterpriseController.getRefactorSuggestions);
router.get('/:repoId/audit', EnterpriseController.getConsolidatedAudit);

export default router;
