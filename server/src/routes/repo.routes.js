import { Router } from 'express';
import { RepoController } from '../controllers/repo.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { connectRepoSchema } from '../validators/repo.validator.js';

const router = Router();

router.use(authenticateJwt);

router.post('/connect', validateRequest(connectRepoSchema), RepoController.connectRepo);
router.get('/:repoId', RepoController.getRepoById);
router.get('/project/:projectId', RepoController.listReposByProject);

export default router;
