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

const router = Router();

router.use('/auth', authRoutes);
router.use('/organizations', orgRoutes);
router.use('/projects', projectRoutes);
router.use('/repositories', repoRoutes);
router.use('/users', userRoutes);
router.use('/intelligence', intelligenceRoutes);
router.use('/reasoning', reasoningRoutes);
router.use('/agents', agentsRoutes);
router.use('/enterprise', enterpriseRoutes);
router.use('/twin', twinRoutes);
router.use('/github', githubRoutes);
router.use('/history', historyRoutes);

export default router;
