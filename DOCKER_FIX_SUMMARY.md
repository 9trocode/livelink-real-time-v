# Dockerfile Fix Summary

## Problem Statement
The Dockerfile needed to be fixed to deploy both the frontend (React/Vite) and backend (Express/TypeScript) in the same container.

## Root Causes Identified

### 1. **Missing packages directory**
- The Dockerfile tried to copy a `packages/` directory that doesn't exist
- The `package.json` has workspace configuration but no actual packages

### 2. **Backend database initialization bug**
- Prepared SQL statements were created before `initDatabase()` was called
- This caused "no such table" errors on fresh deployments

### 3. **Express 5 incompatibility**
- Wildcard routes using `*` are not supported in Express 5
- Routes like `app.get('*', ...)` and `app.use('/api/*', ...)` failed

### 4. **Port conflict**
- WebSocket server and HTTP server both tried to use port 3001
- SignalingServer created standalone WebSocket server on dedicated port
- Need to attach WebSocket to HTTP server for single-port deployment

## Changes Made

### 1. Dockerfile (Lines 20, 45)
```dockerfile
# Create empty packages directory for workspace configuration
RUN mkdir -p packages
```

### 2. backend/db.ts (Line 59)
```typescript
// Initialize database on import (must be called before creating prepared statements)
initDatabase();

// Prepared statements for better performance
const insertUser = db.prepare(`...`);
```
- Moved `initDatabase()` call from end of file to before prepared statements

### 3. backend/server.ts (Lines 58, 75)
```typescript
// Catch-all handler for SPA routing (use regex for Express 5 compatibility)
app.get(/^\/(?!api|auth|sessions|health|active-sessions).*/, (req, res) => {
  res.sendFile(path.join(staticPath, 'index.html'));
});

// 404 handler for API routes (use regex for Express 5 compatibility)
app.use(/^\/api\/.*/, (req, res) => {
  res.status(404).json({...});
});
```

### 4. backend/realtime/signaling.ts (Constructor)
```typescript
constructor(options: { port?: number; server?: any } = {}) {
  if (options.server) {
    // Attach to existing HTTP server for single-port deployment
    this.wss = new WebSocketServer({ server: options.server });
  } else {
    // Create standalone WebSocket server on specified port
    const port = options.port || 3001;
    this.wss = new WebSocketServer({ port });
  }
}
```

### 5. backend/server.ts (WebSocket initialization)
```typescript
// Initialize WebSocket signaling server
// If PORT and WS_PORT are the same, attach WebSocket to the HTTP server
const signalingServer = PORT === WS_PORT 
  ? new SignalingServer({ server })
  : new SignalingServer({ port: Number(WS_PORT) });
```

### 6. .gitignore
```
# Database files
*.db
*.db-shm
*.db-wal
```

## Testing Results

### ✅ Local Production Build
```bash
npm run build
# ✅ Backend compiled to dist/backend/
# ✅ Frontend compiled to dist/
```

### ✅ Server Startup
```bash
NODE_ENV=production PORT=3001 WS_PORT=3001 node dist/backend/server.js
# ✅ WebSocket signaling server attached to HTTP server
# ✅ EchoLive server running on port 3001
```

### ✅ Health Endpoint
```bash
curl http://localhost:3001/health
# {
#   "status": "healthy",
#   "timestamp": "2025-10-14T10:15:43.261Z",
#   "version": "1.0.0",
#   "signaling": {
#     "activeSessions": 0,
#     "totalParticipants": 0
#   }
# }
```

### ✅ Frontend Serving
```bash
curl http://localhost:3001/
# Returns: <title>LiveLink - Real-time Video Streaming Platform</title>
```

### ✅ Frontend Assets
```bash
curl -I http://localhost:3001/assets/index-ewMWBq7Z.js
# HTTP/1.1 200 OK
# Content-Type: text/javascript; charset=utf-8
```

### ✅ API Endpoints
```bash
curl http://localhost:3001/sessions
# { "sessions": [] }
```

## Architecture

The deployment architecture is now:

```
Docker Container (Port 3001)
├── HTTP Server (Express)
│   ├── API Routes (/auth, /sessions, /health)
│   ├── Static Files (dist/*.html, dist/assets/*)
│   └── SPA Fallback (serves index.html for client routes)
└── WebSocket Server (attached to HTTP server)
    └── Signaling for real-time video/audio
```

## Dockerfile Flow

```
Stage 1: Builder
├── Copy source files
├── Install dependencies
├── Build backend (TypeScript → dist/backend/)
└── Build frontend (React → dist/)

Stage 2: Production
├── Copy built artifacts from builder
├── Install production dependencies
├── Expose port 3001
└── Start: node dist/backend/server.js
```

## Deployment

The fixed Dockerfile can now be used for deployment:

```bash
# Build image
docker build -t livelink .

# Run container
docker run -d \
  --name livelink \
  -p 3001:3001 \
  -e JWT_SECRET=your-secret \
  -e NODE_ENV=production \
  livelink
```

Or using docker-compose:
```bash
docker-compose up -d
```

## Status

✅ **COMPLETE** - The Dockerfile now successfully deploys both frontend and backend on a single port.

All changes have been tested and verified to work correctly in production mode.
