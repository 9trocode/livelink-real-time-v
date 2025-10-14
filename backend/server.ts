import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import authRoutes from './api/auth.js';
import sessionRoutes from './api/sessions.js';
import { SignalingServer } from './realtime/signaling.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3000;
const WS_PORT = process.env.WS_PORT || 3001;

// Initialize WebSocket signaling server
// If PORT and WS_PORT are the same, attach WebSocket to the HTTP server
// Otherwise, create a standalone WebSocket server on WS_PORT
const signalingServer = PORT === WS_PORT 
  ? new SignalingServer({ server })
  : new SignalingServer({ port: Number(WS_PORT) });

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || ['http://localhost:3000', 'http://localhost:5173'],
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Trust proxy for rate limiting (when deployed behind reverse proxy)
app.set('trust proxy', 1);

// Health check endpoint
app.get('/health', (req, res) => {
  const stats = signalingServer.getSessionStats();
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    signaling: {
      activeSessions: stats.sessionCount,
      totalParticipants: stats.totalParticipants
    }
  });
});

// API Routes
app.use('/auth', authRoutes);
app.use('/sessions', sessionRoutes);
app.get('/active-sessions', sessionRoutes); // Alias for getting active sessions

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  const staticPath = path.join(__dirname, '../../dist');
  app.use(express.static(staticPath));
  
  // Catch-all handler for SPA routing (use regex for Express 5 compatibility)
  app.get(/^\/(?!api|auth|sessions|health|active-sessions).*/, (req, res) => {
    res.sendFile(path.join(staticPath, 'index.html'));
  });
}

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  
  res.status(err.status || 500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 handler for API routes (use regex for Express 5 compatibility)
app.use(/^\/api\/.*/, (req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `API endpoint ${req.originalUrl} not found`
  });
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Start server
server.listen(PORT, () => {
  console.log(`🚀 EchoLive server running on port ${PORT}`);
  console.log(`🔗 WebSocket signaling server running on port ${WS_PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  
  if (process.env.NODE_ENV === 'development') {
    console.log(`🔧 Development mode - API available at http://localhost:${PORT}`);
  }
});

export default app;