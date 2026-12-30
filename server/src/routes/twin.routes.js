import { Router } from 'express';
import { TwinController } from '../controllers/twin.controller.js';

const router = Router();

router.get('/graph', TwinController.getGraph);
router.get('/files', TwinController.getFiles);
router.get('/file-content', TwinController.getFileContent);
router.post('/simulate', TwinController.simulateChange);
router.post('/generate-fix', TwinController.generateFix);
router.post('/apply-fix', TwinController.applyFix);

export default router;
