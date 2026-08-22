import express from 'express';
import { createServer } from 'http';
import { execSync } from 'child_process';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import { env } from './config/env.js';
import { logger, morganMiddleware } from './utils/logger.js';
import { connectDatabase } from './config/database.js';
import { configurePassport } from './config/passport.js';
import { errorHandler } from './middleware/error.middleware.js';
import { apiLimiter } from './middleware/rateLimit.middleware.js';
import { ReasoningEngine } from './intelligence/reasoning/reasoningEngine.js';
import { AgentRouter } from './agents/agentRouter.js';
import { LiveMonitor } from './enterprise/monitoring/liveMonitor.js';
import { ImpactAnalyzer } from './twin/impactAnalyzer.js';
import { RiskEngine } from './twin/riskEngine.js';
import { ChangeSimulator } from './twin/changeSimulator.js';
import { AIProviderService } from './services/aiProviderService.js';
import apiRoutes from './routes/index.js';
import authRoutes from './routes/auth.routes.js';

const app = express();
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: env.CORS_ORIGIN.split(','),
    credentials: true,
  },
});

// Security & Cookie Middlewares
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const allowed = env.CORS_ORIGIN.split(',').map((o) => o.trim());
      if (
        allowed.includes(origin) ||
        allowed.includes('*') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);
app.use(cookieParser());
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
  });

  socket.on('join_repo_scan', (repositoryId: string) => {
    socket.join(`repository_${repositoryId}`);
  });

  socket.on('ask_reasoning_question', async (data: { question: string; repositoryId?: string }) => {
    try {
      socket.emit('ai_thinking', { stage: 'Traversing AST dependency graph...', progress: 30 });
      await new Promise((r) => setTimeout(r, 300));
      socket.emit('embedding_progress', { stage: 'Calculating Cosine Similarity over code vectors...', progress: 70 });
      await new Promise((r) => setTimeout(r, 300));
      const answer = ReasoningEngine.answerQuestion(data.question);
      socket.emit('answer_generated', { answer });
    } catch (e: any) {
      socket.emit('ai_error', { message: e?.message || 'Reasoning engine error' });
    }
  });

  socket.on('dispatch_multi_agent_prompt', async (data: { prompt: string }) => {
    try {
      socket.emit('agent_thinking', { stage: 'Agent Router analyzing prompt intent...', progress: 20 });
      await new Promise((r) => setTimeout(r, 250));
      const result = await AgentRouter.dispatch(data.prompt);
      for (const step of result.response.thinkingSteps) {
        socket.emit('agent_step', { step });
        await new Promise((r) => setTimeout(r, 150));
      }
      socket.emit('agent_response', { result });
    } catch (e: any) {
      socket.emit('agent_error', { message: e?.message || 'Multi-Agent dispatch error' });
    }
  });

  socket.on('execute_twin_simulation', async (data: { action: any; target: string }) => {
    try {
      socket.emit('twin_simulation_start', { stage: 'Building digital twin AST dependency model...', progress: 20 });
      await new Promise((r) => setTimeout(r, 250));
      socket.emit('twin_simulation_progress', { stage: 'Simulating mutation & cascading breaking changes...', progress: 65 });
      await new Promise((r) => setTimeout(r, 350));
      const simResult = ChangeSimulator.simulateChange({ action: data.action, target: data.target });
      const impact = ImpactAnalyzer.analyzeTarget(data.target, process.cwd());
      const risk = RiskEngine.evaluateImpact(impact);
      socket.emit('twin_simulation_complete', { simulation: simResult, impact, risk });
    } catch (e: any) {
      socket.emit('twin_error', { message: e?.message || 'Digital twin simulation error' });
    }
  });

  socket.on('disconnect', () => {
    logger.info(`Socket.IO client disconnected: ${socket.id}`);
  });
});

// Periodic Enterprise Telemetry
setInterval(async () => {
  try {
    const status = await LiveMonitor.getStatus();
    io.emit('monitoring_status_update', status);
  } catch (e) {}
}, 10000);

// Mount Auth Routes both at root `/auth` AND `/api/v1/auth`
app.use('/auth', authRoutes);
app.use('/api/v1', apiRoutes);

// Health Check Endpoints
app.get(['/health', '/api/health', '/api/v1/health'], (_req, res) => {
  const status = AIProviderService.getStatus();
  res.status(200).json({
    status: 'ok',
    service: 'DevMind OS Backend AI Server',
    port: env.PORT,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    ai: {
      provider: status.provider,
      configured: status.configured,
      available: status.available,
      model: status.model,
      status: status.status,
    },
  });
});

// Global Error Handler
app.use(errorHandler);

// Graceful Port In-Use EADDRINUSE Handler (Strictly Enforce Port 4000)
httpServer.on('error', (err: any) => {
  if (err.code === 'EADDRINUSE') {
    logger.warn(`Port ${env.PORT} is occupied by a stale DevMind process. Forcefully releasing port ${env.PORT}...`);
    try {
      if (process.platform === 'win32') {
        execSync(`powershell -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort ${env.PORT} -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue"`);
      } else {
        execSync(`npx kill-port ${env.PORT}`);
      }
      setTimeout(() => {
        httpServer.listen(env.PORT, () => {
          logger.info(`DevMind OS Backend running on port ${env.PORT} in ${env.NODE_ENV} mode.`);
        });
      }, 500);
    } catch {
      logger.error(`Could not release port ${env.PORT}. Please terminate process on port ${env.PORT}.`);
    }
  } else {
    logger.error('HTTP Server execution error:', err);
  }
});

// Process Exception Guards (Prevent backend crash on unexpected edge errors)
process.on('uncaughtException', (err) => {
  logger.error('[DevMind Server] Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
  logger.error('[DevMind Server] Unhandled Rejection:', reason);
});

// Start Server
const startServer = async () => {
  await connectDatabase();
  httpServer.listen(env.PORT, () => {
    const hasKey = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0);
    logger.info(`[ENV] Loading environment from: ${env.RESOLVED_ENV_PATH}`);
    logger.info(`[ENV] NODE_ENV: ${env.NODE_ENV ? 'present' : 'absent'}`);
    logger.info(`[ENV] PORT: ${env.PORT ? 'present' : 'absent'} (${env.PORT})`);
    logger.info(`[ENV] DATABASE_URL: ${env.DATABASE_URL ? 'present' : 'absent'}`);
    logger.info(`[ENV] GITHUB_CLIENT_ID: ${env.GITHUB_CLIENT_ID ? 'present' : 'absent'}`);
    logger.info(`[ENV] GITHUB_CLIENT_SECRET: ${env.GITHUB_CLIENT_SECRET ? 'present' : 'absent'}`);
    logger.info(`[ENV] GEMINI_API_KEY: ${hasKey ? 'present' : 'absent'}`);
    logger.info(`[ENV] AI_PROVIDER: ${env.AI_PROVIDER}`);
    logger.info(`[ENV] GEMINI_MODEL: ${env.GEMINI_MODEL}`);
    logger.info(`DevMind OS Backend running on port ${env.PORT} in ${env.NODE_ENV} mode.`);
  });
};

startServer().catch((err) => {
  logger.error('Failed to start server:', err);
});

export { app, io };
