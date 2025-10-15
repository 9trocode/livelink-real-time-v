# Docker Architecture - Frontend & Backend Integration

## Overview

This document explains how LiveLink's Docker setup serves both the frontend and backend from a single container on a single port (3001).

## Architecture

```
┌─────────────────────────────────────────────────────┐
│         Docker Container (Port 3001)                │
│                                                     │
│  ┌───────────────────────────────────────────────┐ │
│  │      Node.js HTTP Server (Express)            │ │
│  │                                               │ │
│  │  ┌─────────────────────────────────────────┐ │ │
│  │  │  Request Router                         │ │ │
│  │  │                                         │ │ │
│  │  │  • /health        → Health Check       │ │ │
│  │  │  • /auth/*        → Auth API Routes    │ │ │
│  │  │  • /sessions/*    → Session API Routes │ │ │
│  │  │  • /assets/*      → Static Assets      │ │ │
│  │  │  • /*            → Frontend SPA        │ │ │
│  │  └─────────────────────────────────────────┘ │ │
│  │                                               │ │
│  │  Static File Middleware:                     │ │
│  │  • Serves dist/index.html                    │ │
│  │  • Serves dist/assets/* (JS, CSS, images)    │ │
│  │                                               │ │
│  └───────────────────────────────────────────────┘ │
│                                                     │
│  ┌───────────────────────────────────────────────┐ │
│  │   WebSocket Server (ws)                       │ │
│  │   • Attached to HTTP server                   │ │
│  │   • Handles real-time signaling               │ │
│  │   • WebRTC peer connections                   │ │
│  └───────────────────────────────────────────────┘ │
│                                                     │
│  ┌───────────────────────────────────────────────┐ │
│  │   SQLite Database                             │ │
│  │   • User data                                 │ │
│  │   • Session data                              │ │
│  └───────────────────────────────────────────────┘ │
│                                                     │
└─────────────────────────────────────────────────────┘
```

## How It Works

### 1. Build Process

The Dockerfile uses a multi-stage build:

```dockerfile
# Stage 1: Builder
FROM node:20-alpine AS builder
# - Install dependencies
# - Build backend: TypeScript → dist/backend/server.js
# - Build frontend: React → dist/index.html + dist/assets/*

# Stage 2: Production
FROM node:20-alpine AS production
# - Copy built artifacts from builder
# - Install production dependencies only
# - Start: node dist/backend/server.js
```

**Key Configuration:**
- `vite.config.ts` has `emptyOutDir: false` to preserve backend files
- Build order: backend first, then frontend (preserves backend artifacts)

### 2. Request Routing

When a request comes to port 3001, the Express server routes it:

#### API Routes (Priority 1)
```typescript
app.use('/auth', authRoutes);      // Authentication endpoints
app.use('/sessions', sessionRoutes); // Session management
app.get('/health', healthHandler);   // Health check
```

#### Static Files (Priority 2)
```typescript
app.use(express.static(staticPath));
// Serves files from dist/ directory:
// - /assets/index-[hash].js
// - /assets/index-[hash].css
// - /assets/images/*
```

#### SPA Fallback (Priority 3)
```typescript
app.get(/^\/(?!api|auth|sessions|health|active-sessions).*/, (req, res) => {
  res.sendFile(path.join(staticPath, 'index.html'));
});
```

Any route that doesn't match API endpoints serves the React SPA, enabling client-side routing.

### 3. WebSocket Integration

The WebSocket server is attached to the HTTP server:

```typescript
const server = createServer(app);
const signalingServer = new SignalingServer({ server });

server.listen(PORT, () => {
  // Both HTTP and WebSocket available on same port
});
```

This allows:
- Single port deployment (simpler firewall rules)
- Shared connection handling
- Unified TLS termination

## Request Flow Examples

### Example 1: Frontend Page Request
```
User Browser → http://localhost:3001/dashboard
              ↓
Docker Container (Port 3001)
              ↓
Express Server checks routes:
  ❌ Not /auth/*
  ❌ Not /sessions/*
  ❌ Not /health
  ❌ Not a static file
  ✅ Matches SPA fallback
              ↓
Serve dist/index.html
              ↓
Browser loads React app
              ↓
React Router handles /dashboard on client side
```

### Example 2: API Request
```
React App → fetch('http://localhost:3001/sessions')
            ↓
Docker Container (Port 3001)
            ↓
Express Server checks routes:
  ❌ Not /auth/*
  ✅ Matches /sessions route
            ↓
sessionRoutes handler processes request
            ↓
Return JSON response
```

### Example 3: Static Asset Request
```
Browser → http://localhost:3001/assets/index-abc123.js
          ↓
Docker Container (Port 3001)
          ↓
Express Server checks routes:
  ❌ Not /auth/*
  ❌ Not /sessions/*
  ✅ Matches static file middleware
          ↓
Serve file from dist/assets/index-abc123.js
          ↓
Return JavaScript file
```

### Example 4: WebSocket Connection
```
React App → new WebSocket('ws://localhost:3001')
            ↓
Docker Container (Port 3001)
            ↓
HTTP Server upgrades connection to WebSocket
            ↓
SignalingServer handles WebSocket messages
            ↓
Real-time peer-to-peer signaling
```

## File Structure

```
/app/
├── dist/                      # Built artifacts
│   ├── backend/
│   │   └── server.js         # Backend entry point
│   ├── index.html            # Frontend entry point
│   └── assets/               # Frontend assets
│       ├── index-[hash].js   # Bundled React app
│       └── index-[hash].css  # Bundled styles
├── db/
│   └── livelink.db          # SQLite database
└── node_modules/             # Production dependencies
```

## Environment Variables

All key settings configured via environment variables:

```env
NODE_ENV=production           # Production mode
PORT=3001                     # HTTP server port
WS_PORT=3001                  # WebSocket port (same as HTTP)
DATABASE_PATH=/app/db/livelink.db
JWT_SECRET=your-secret-key
```

**Important:** `PORT` and `WS_PORT` must be the same for single-port deployment.

## Advantages of This Architecture

### 1. **Simplified Deployment**
- Single container to manage
- Single port to expose
- No need for reverse proxy (though recommended for production)

### 2. **Development-Production Parity**
- Same build process locally and in Docker
- Same port configuration
- Predictable behavior

### 3. **Efficient Resource Usage**
- Single Node.js process
- Shared memory and file handles
- Lower container overhead

### 4. **Easy HTTPS Setup**
- One TLS certificate needed
- Secure WebSocket (WSS) automatically works
- No mixed content warnings

### 5. **Simplified CORS**
- No cross-origin issues (same origin)
- No CORS preflight requests
- Cookies work seamlessly

## Deployment Commands

### Using Docker Compose (Recommended)
```bash
# Build and start
docker compose up -d

# View logs
docker compose logs -f

# Stop
docker compose down
```

### Using Docker Directly
```bash
# Build image
docker build -t livelink .

# Run container
docker run -d \
  --name livelink \
  -p 3001:3001 \
  -e JWT_SECRET=your-secret-key \
  -e NODE_ENV=production \
  -v livelink-db:/app/db \
  livelink

# View logs
docker logs -f livelink

# Stop and remove
docker stop livelink && docker rm livelink
```

## Verification

To verify the setup is working correctly:

```bash
# Run verification script
./verify-docker-setup.sh

# Or manually test endpoints:

# 1. Health check (API)
curl http://localhost:3001/health

# 2. Frontend (HTML)
curl http://localhost:3001/

# 3. Static asset
curl -I http://localhost:3001/assets/index-[hash].js

# 4. API endpoint
curl http://localhost:3001/sessions
```

## Troubleshooting

### Frontend not loading
- Check `NODE_ENV=production` is set
- Verify `dist/` directory exists with index.html
- Check logs: `docker compose logs -f`

### API routes not working
- Verify routes are registered before static middleware
- Check backend compiled successfully
- Review API endpoint paths

### WebSocket connection fails
- Ensure `PORT === WS_PORT` (same port)
- Check WebSocket server is attached to HTTP server
- Verify no reverse proxy issues

## Related Documentation

- [DEPLOYMENT.md](./DEPLOYMENT.md) - Full deployment guide
- [DOCKER_FIX_SUMMARY.md](./DOCKER_FIX_SUMMARY.md) - Fix history
- [DOCKER_BUILD_FIX.md](./DOCKER_BUILD_FIX.md) - Build fixes
- [DOCKER_QUICKSTART.md](./DOCKER_QUICKSTART.md) - Quick start guide

## Summary

✅ **Single Dockerfile** builds both frontend and backend  
✅ **Single Container** runs on port 3001  
✅ **Backend serves frontend** static files via Express  
✅ **Same port** handles HTTP, API, and WebSocket  
✅ **Production-ready** with health checks and graceful shutdown  

This architecture successfully implements the requirement: **"start the frontend and the backend in a single docker file and route the frontend through the backend."**
