import { Router } from 'express';
import { OverviewController } from '../controllers/overview.controller.js';

const router = Router();

router.get('/', OverviewController.getOverview);

export default router;
