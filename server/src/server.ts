import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import passport from 'passport';
import { env } from './config/env.js';
import { logger, morganMiddleware } from './utils/logger.js';
import { connectDatabase } from './config/database.js';
import { configurePassport } from './config/passport.js';
import { errorHandler } from './middleware/error.middleware.js';
import { apiLimiter } from './middleware/rateLimit.middleware.js';
import { startScanWorker } from './intelligence/jobs/scanWorker.js';
import { ReasoningEngine } from './intelligence/reasoning/reasoningEngine.js';
import { AgentRouter } from './agents/agentRouter.js';
import { LiveMonitor } from './enterprise/monitoring/liveMonitor.js';
import { ImpactAnalyzer } from './twin/impactAnalyzer.js';
import { RiskEngine } from './twin/riskEngine.js';
import { ChangeSimulator } from './twin/changeSimulator.js';
import apiRoutes from './routes/index.js';

const app = express();
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: env.CORS_ORIGIN.split(','),
    credentials: true,
  },
});

// Security & Logging Middlewares
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(','),
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morganMiddleware);

// Rate Limiter
app.use('/api', apiLimiter);

// Passport Authentication Configuration
app.use(passport.initialize());
configurePassport();

// Socket.IO Telemetry, Multi-Agent & Digital Twin Events
io.on('connection', (socket) => {
  logger.info(`Socket.IO client connected: ${socket.id}`);

  socket.on('join_project', (projectId: string) => {
    socket.join(`project_${projectId}`);
    logger.info(`Client ${socket.id} joined room project_${projectId}`);
  });

  socket.on('join_repo_scan', (repositoryId: string) => {
    socket.join(`repository_${repositoryId}`);
    logger.info(`Client ${socket.id} joined room repository_${repositoryId}`);
  });

  // Real-time AI Reasoning Q&A Event
  socket.on('ask_reasoning_question', async (data: { question: string; repositoryId?: string }) => {
    try {
      socket.emit('ai_thinking', { stage: 'Traversing AST dependency graph...', progress: 30 });
      await new Promise((r) => setTimeout(r, 400));

      socket.emit('embedding_progress', { stage: 'Calculating Cosine Similarity over code vectors...', progress: 70 });
      await new Promise((r) => setTimeout(r, 400));

      const answer = ReasoningEngine.answerQuestion(data.question);
      socket.emit('answer_generated', { answer });
    } catch (e: any) {
      socket.emit('ai_error', { message: e?.message || 'Reasoning engine error' });
    }
  });

  // Real-Time Multi-Agent Streaming Event
  socket.on('dispatch_multi_agent_prompt', async (data: { prompt: string }) => {
    try {
      socket.emit('agent_thinking', { stage: 'Agent Router analyzing prompt intent...', progress: 20 });
      await new Promise((r) => setTimeout(r, 300));

      const result = await AgentRouter.dispatch(data.prompt);

      for (const step of result.response.thinkingSteps) {
        socket.emit('agent_step', { step });
        await new Promise((r) => setTimeout(r, 200));
      }

      socket.emit('agent_response', { result });
    } catch (e: any) {
      socket.emit('agent_error', { message: e?.message || 'Multi-Agent dispatch error' });
    }
  });

  // Real-Time Digital Twin Simulation Event
  socket.on('execute_twin_simulation', async (data: { action: any; target: string }) => {
    try {
      socket.emit('twin_simulation_start', { stage: 'Building digital twin AST dependency model...', progress: 20 });
      await new Promise((r) => setTimeout(r, 300));

      socket.emit('twin_simulation_progress', { stage: 'Simulating mutation & cascading breaking changes...', progress: 65 });
      await new Promise((r) => setTimeout(r, 400));

      const simResult = ChangeSimulator.simulateChange({ action: data.action, target: data.target });
      const impact = ImpactAnalyzer.analyzeTarget(data.target, 'file', process.cwd());
      const risk = RiskEngine.evaluateRisk(data.action, impact);

      socket.emit('twin_simulation_complete', {
        simulation: simResult,
        impact,
        risk,
      });
    } catch (e: any) {
      socket.emit('twin_error', { message: e?.message || 'Digital twin simulation error' });
    }
  });

  socket.on('disconnect', () => {
    logger.info(`Socket.IO client disconnected: ${socket.id}`);
  });
});

// Periodic Enterprise Live Telemetry Emission
setInterval(async () => {
  try {
    const status = await LiveMonitor.getStatus();
    io.emit('monitoring_status_update', status);
  } catch (e) {}
}, 10000);

// Start BullMQ Repository Intelligence Scan Worker
startScanWorker(io);

// Route Registry
app.use('/api/v1', apiRoutes);

// Health Check
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
  });
});

// Global Error Handler
app.use(errorHandler);

// Start Server
const startServer = async () => {
  await connectDatabase();

  httpServer.listen(env.PORT, () => {
    logger.info(`DevMind OS Backend running on port ${env.PORT} in ${env.NODE_ENV} mode.`);
  });
};

startServer().catch((err) => {
  logger.error('Failed to start server:', err);
});

export { app, io };
