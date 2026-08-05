import { Router } from 'express';
import { AgentsController } from '../controllers/agents.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateJwt);

router.post('/dispatch', AgentsController.dispatchPrompt);
router.get('/list', AgentsController.listAgents);
router.get('/history', AgentsController.getHistory);

export default router;
