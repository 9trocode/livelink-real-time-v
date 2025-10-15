# Docker Deployment - Single Container Architecture

## Overview

LiveLink uses a **unified Docker architecture** where both the frontend and backend run in a single container on a single port (3001).

## How It Works

```
┌────────────────────────────────────────┐
│   Docker Container (Port 3001)        │
│                                        │
│   ┌─────────────────────────────────┐ │
│   │  Node.js (Express Server)       │ │
│   │                                 │ │
│   │  • Serves React frontend        │ │
│   │  • Handles API requests         │ │
│   │  • WebSocket signaling          │ │
│   │  • SQLite database              │ │
│   └─────────────────────────────────┘ │
│                                        │
└────────────────────────────────────────┘
```

The backend Express server:
1. **Serves static files** - Frontend React app from `dist/` directory
2. **Routes API calls** - Handles `/auth`, `/sessions`, `/health` endpoints
3. **Manages WebSocket** - Real-time signaling on the same port
4. **Handles database** - SQLite for persistence

## Quick Start

```bash
# 1. Set environment
cp .env.example .env

# 2. Deploy
docker compose up -d

# 3. Access
# Open http://localhost:3001
```

## Verification

```bash
# Automated checks
./verify-docker-setup.sh

# Manual tests
curl http://localhost:3001/health    # API
curl http://localhost:3001/          # Frontend
```

## Key Benefits

✅ **Simple Deployment** - One container, one port  
✅ **No CORS Issues** - Same origin for frontend/backend  
✅ **Easy HTTPS** - Single TLS certificate  
✅ **Resource Efficient** - Single Node.js process  
✅ **Production Ready** - Health checks, graceful shutdown  

## Architecture Details

| Component | Port | Description |
|-----------|------|-------------|
| HTTP Server | 3001 | Express.js handling all HTTP |
| WebSocket | 3001 | Attached to HTTP server |
| Frontend | - | Static files served by Express |
| API | 3001 | REST endpoints on Express |
| Database | - | SQLite file in persistent volume |

## Request Flow

```
User Browser
    │
    ├─→ GET / 
    │   └─→ Express serves dist/index.html (React app)
    │
    ├─→ GET /assets/app.js
    │   └─→ Express serves static file
    │
    ├─→ POST /auth/guest
    │   └─→ Express API handler
    │
    └─→ WebSocket upgrade
        └─→ SignalingServer handles real-time
```

## Documentation

- **[DOCKER_ARCHITECTURE.md](./DOCKER_ARCHITECTURE.md)** - Detailed architecture explanation
- **[DOCKER_QUICK_REFERENCE.md](./DOCKER_QUICK_REFERENCE.md)** - Commands and quick reference
- **[DEPLOYMENT.md](./DEPLOYMENT.md)** - Production deployment guide
- **[DOCKER_QUICKSTART.md](./DOCKER_QUICKSTART.md)** - Step-by-step quick start

## Build Process

The Dockerfile uses multi-stage build:

**Stage 1: Builder**
```dockerfile
# Install dependencies
# Build backend: TypeScript → dist/backend/
# Build frontend: React → dist/ + dist/assets/
```

**Stage 2: Production**
```dockerfile
# Copy built artifacts
# Install production dependencies only
# Start: node dist/backend/server.js
```

## Files & Configuration

### Key Files
- `Dockerfile` - Multi-stage build configuration
- `docker-compose.yml` - Compose configuration
- `backend/server.ts` - Server that routes frontend through backend
- `vite.config.ts` - Build config (preserves backend artifacts)

### Environment Variables
```env
NODE_ENV=production       # Enables static file serving
PORT=3001                 # HTTP server port
WS_PORT=3001             # Must match PORT
JWT_SECRET=<secret>      # Authentication secret
```

## Testing

### Verification Script
```bash
./verify-docker-setup.sh
```
Checks:
- Docker configuration
- Backend server setup
- Build configuration
- Environment setup

### Integration Tests
```bash
./test-docker-integration.sh
```
Tests:
- Docker build
- Container startup
- Health endpoint
- Frontend serving
- API endpoints
- Single process architecture

## Common Commands

```bash
# Start
docker compose up -d

# Stop
docker compose down

# Logs
docker compose logs -f

# Rebuild
docker compose up -d --build

# Health check
curl http://localhost:3001/health
```

## Troubleshooting

### Container won't start
```bash
docker compose logs -f
```

### Port conflict
Change port in `docker-compose.yml`:
```yaml
ports:
  - "8080:3001"
```

### Frontend not loading
Verify `NODE_ENV=production`:
```bash
docker exec livelink printenv NODE_ENV
```

### Full reset
```bash
docker compose down -v
docker compose up -d --build
```

## Status

✅ **Production Ready**

The Docker setup successfully implements:
- Single container deployment
- Frontend served through backend
- Single port (3001) for all traffic
- Health monitoring
- Persistent data storage
- Graceful shutdown

---

For more details, see [DOCKER_ARCHITECTURE.md](./DOCKER_ARCHITECTURE.md)
