import { Router } from 'express';
import authRoutes from './auth.routes.js';
import orgRoutes from './org.routes.js';
import projectRoutes from './project.routes.js';
import repoRoutes from './repo.routes.js';
import userRoutes from './user.routes.js';
import intelligenceRoutes from './intelligence.routes.js';
import reasoningRoutes from './reasoning.routes.js';
import agentsRoutes from './agents.routes.js';
import enterpriseRoutes from './enterprise.routes.js';
import twinRoutes from './twin.routes.js';
import githubRoutes from './github.routes.js';
import historyRoutes from './history.routes.js';
import overviewRoutes from './overview.routes.js';
import { optionalAuthenticateJwt } from '../middleware/auth.middleware.js';
import { withActiveProject } from '../services/activeProject.js';

const router = Router();
/** These answer about one project: the one this account has open. */
const aboutProject = [optionalAuthenticateJwt, withActiveProject];

router.use('/auth', authRoutes);
router.use('/organizations', orgRoutes);
router.use('/projects', projectRoutes);
router.use('/repositories', repoRoutes);
router.use('/users', userRoutes);
router.use('/intelligence', aboutProject, intelligenceRoutes);
router.use('/reasoning', reasoningRoutes);
router.use('/agents', agentsRoutes);
router.use('/enterprise', aboutProject, enterpriseRoutes);
router.use('/twin', aboutProject, twinRoutes);
router.use('/github', aboutProject, githubRoutes);
router.use('/history', optionalAuthenticateJwt, historyRoutes);
router.use('/overview', aboutProject, overviewRoutes);

export default router;
