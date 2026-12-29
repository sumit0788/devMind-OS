import { Router } from 'express';
import { HistoryController } from '../controllers/history.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', HistoryController.getHistory);
router.post('/select/:id', authenticateJwt, HistoryController.selectHistoryItem);
router.post('/compare', authenticateJwt, HistoryController.compareRepositories);
router.delete('/:id', authenticateJwt, HistoryController.deleteHistoryItem);

export default router;
