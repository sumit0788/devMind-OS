import { Router } from 'express';
import { ReasoningController } from '../controllers/reasoning.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateJwt);

router.get('/:repoId/summary', ReasoningController.getSummary);
router.post('/search', ReasoningController.semanticSearch);
router.post('/ask', ReasoningController.askQuestion);
router.post('/explain', ReasoningController.explainCode);
router.post('/impact', ReasoningController.analyzeImpact);
router.post('/generate-docs', ReasoningController.generateDocs);

export default router;
