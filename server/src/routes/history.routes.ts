import { Router, Request, Response } from 'express';
import { HistoryController } from '../controllers/history.controller.js';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  (req as any).res = res;
  return HistoryController.getHistory(req);
});

router.post('/select/:id', (req: Request, res: Response) => {
  return HistoryController.selectHistoryItem(req, res);
});

router.post('/compare', (req: Request, res: Response) => {
  return HistoryController.compareRepositories(req, res);
});

router.delete('/:id', (req: Request, res: Response) => {
  return HistoryController.deleteHistoryItem(req, res);
});

export default router;
