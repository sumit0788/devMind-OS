import { Router } from 'express';
import { ProjectController } from '../controllers/project.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createProjectSchema } from '../validators/project.validator.js';

const router = Router();

router.use(authenticateJwt);

router.post('/', validateRequest(createProjectSchema), ProjectController.createProject);
router.get('/:projectId', ProjectController.getProjectById);
router.get('/org/:orgId', ProjectController.listProjectsByOrg);

export default router;
