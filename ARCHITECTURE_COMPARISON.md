# Architecture Comparison: Development vs Production

This document illustrates how LiveLink's architecture differs between development and production deployments.

## Development Mode (Separate Processes)

In development, frontend and backend run as **separate processes** on **different ports**:

```
┌─────────────────────────────────────────────────────┐
│  Your Computer                                      │
│                                                     │
│  ┌──────────────────────────┐  ┌────────────────┐ │
│  │  Vite Dev Server         │  │  Express API   │ │
│  │  Port: 5173              │  │  Port: 3000    │ │
│  │                          │  │                │ │
│  │  • React hot reload      │  │  • API routes  │ │
│  │  • Fast refresh          │  │  • WebSocket   │ │
│  │  • Dev tools             │  │  • Database    │ │
│  └──────────────────────────┘  └────────────────┘ │
│              │                          │          │
│              └──── CORS requests ───────┘          │
│                                                     │
└─────────────────────────────────────────────────────┘

User Browser
    ├─→ http://localhost:5173/  (Frontend)
    └─→ http://localhost:3000/  (API calls)
```

### Development Characteristics
- ✅ Fast hot reload
- ✅ Better debugging
- ⚠️ Two separate servers
- ⚠️ CORS configuration needed
- ⚠️ Different URLs for frontend/backend

## Production Mode (Single Container)

In production, everything runs in a **single container** on a **single port**:

```
┌─────────────────────────────────────────────────────┐
│  Docker Container                                   │
│  Port: 3001                                         │
│                                                     │
│  ┌───────────────────────────────────────────────┐ │
│  │  Node.js Process                              │ │
│  │                                               │ │
│  │  ┌─────────────────────────────────────────┐ │ │
│  │  │  Express HTTP Server                    │ │ │
│  │  │                                         │ │ │
│  │  │  ┌────────────┐  ┌──────────────────┐  │ │ │
│  │  │  │ Static     │  │ API Routes       │  │ │ │
│  │  │  │ Files      │  │ • /auth          │  │ │ │
│  │  │  │ Middleware │  │ • /sessions      │  │ │ │
│  │  │  │            │  │ • /health        │  │ │ │
│  │  │  │ Serves:    │  │                  │  │ │ │
│  │  │  │ • HTML     │  │ Returns:         │  │ │ │
│  │  │  │ • JS       │  │ • JSON           │  │ │ │
│  │  │  │ • CSS      │  │                  │  │ │ │
│  │  │  │ • Images   │  │                  │  │ │ │
│  │  │  └────────────┘  └──────────────────┘  │ │ │
│  │  │                                         │ │ │
│  │  └─────────────────────────────────────────┘ │ │
│  │                                               │ │
│  │  ┌─────────────────────────────────────────┐ │ │
│  │  │  WebSocket Server                       │ │ │
│  │  │  (Attached to HTTP Server)              │ │ │
│  │  └─────────────────────────────────────────┘ │ │
│  │                                               │ │
│  │  ┌─────────────────────────────────────────┐ │ │
│  │  │  SQLite Database                        │ │ │
│  │  │  /app/db/livelink.db                    │ │ │
│  │  └─────────────────────────────────────────┘ │ │
│  │                                               │ │
│  └───────────────────────────────────────────────┘ │
│                                                     │
└─────────────────────────────────────────────────────┘

User Browser
    └─→ http://localhost:3001/  (Everything)
```

### Production Characteristics
- ✅ Single port (simplified deployment)
- ✅ No CORS issues (same origin)
- ✅ Easier SSL/TLS setup
- ✅ Single container to manage
- ✅ Lower resource usage

## Request Routing Examples

### Example 1: Loading the Application

**Development:**
```
User → http://localhost:5173/
     ↓
Vite Dev Server
     ↓
Serves React app with hot reload
     ↓
React needs API data
     ↓
Fetch http://localhost:3000/sessions (CORS request)
     ↓
Express API Server
```

**Production:**
```
User → http://localhost:3001/
     ↓
Docker Container (Port 3001)
     ↓
Express checks routes:
  - Not /auth, /sessions, /health
  - Not /assets/*
  - Matches SPA fallback
     ↓
Serve dist/index.html
     ↓
Browser loads React app
     ↓
React needs API data
     ↓
Fetch /sessions (same origin, no CORS)
     ↓
Express API handler
```

### Example 2: API Call

**Development:**
```
React App → fetch('http://localhost:3000/sessions')
            ↓
Cross-origin request (CORS)
            ↓
Express server (different port)
            ↓
Requires CORS headers
```

**Production:**
```
React App → fetch('/sessions')
            ↓
Same origin (no CORS needed)
            ↓
Express server (same port)
            ↓
API handler processes request
```

### Example 3: WebSocket Connection

**Development:**
```
React App → new WebSocket('ws://localhost:3001')
            ↓
Connects to separate WebSocket port
            ↓
Standalone WebSocket server
```

**Production:**
```
React App → new WebSocket('ws://localhost:3001')
            ↓
WebSocket upgrade on same port
            ↓
WebSocket attached to HTTP server
```

## Build Process

### Development
```bash
# Terminal 1: Backend
npm run backend:dev
  ├─→ ts-node-dev backend/server.ts
  └─→ Runs on port 3000

# Terminal 2: Frontend
npm run frontend:dev
  ├─→ vite
  └─→ Runs on port 5173
```

### Production (Docker)
```bash
docker compose up -d

Docker Build:
  Stage 1 (Builder):
    ├─→ npm run build:backend
    │   └─→ Compile TypeScript → dist/backend/
    └─→ npm run build:frontend
        └─→ Build React → dist/index.html + dist/assets/
  
  Stage 2 (Production):
    ├─→ Copy dist/ from builder
    ├─→ Install production dependencies only
    └─→ Start: node dist/backend/server.js
        └─→ Serves everything on port 3001
```

## Configuration Differences

### Development Configuration

**package.json:**
```json
{
  "scripts": {
    "dev": "concurrently \"npm run backend:dev\" \"npm run frontend:dev\"",
    "backend:dev": "ts-node-dev --esm backend/server.ts",
    "frontend:dev": "vite"
  }
}
```

**Backend (server.ts):**
```typescript
const PORT = process.env.PORT || 3000;
const WS_PORT = process.env.WS_PORT || 3001;

// CORS for cross-origin requests
app.use(cors({
  origin: ['http://localhost:5173'],
  credentials: true
}));
```

**Frontend (Vite):**
```typescript
// Hot reload, fast refresh
// Proxy API calls to backend if needed
```

### Production Configuration

**Dockerfile:**
```dockerfile
# Build both frontend and backend
RUN npm run build

# Start single process
CMD ["node", "dist/backend/server.js"]
```

**Backend (server.ts):**
```typescript
const PORT = process.env.PORT || 3001;
const WS_PORT = process.env.WS_PORT || 3001;

// Serve static files
if (process.env.NODE_ENV === 'production') {
  app.use(express.static('dist'));
  
  // SPA fallback
  app.get(/^\/(?!api|auth|sessions).*/, (req, res) => {
    res.sendFile('dist/index.html');
  });
}
```

## Advantages of Production Architecture

### 1. Simplified Deployment
```
Development:
  Frontend service (port 5173) ─┐
  Backend service (port 3000)  ─┼─→ 2 services, 2 ports
  WebSocket service (port 3001)─┘

Production:
  Single service (port 3001) ───→ 1 service, 1 port
```

### 2. No CORS Configuration
```
Development:
  Frontend (5173) ──CORS──→ Backend (3000)
  ❌ Need CORS middleware
  ❌ Preflight requests
  ❌ Cookie complexity

Production:
  Same Origin (3001)
  ✅ No CORS needed
  ✅ No preflight overhead
  ✅ Simple cookie handling
```

### 3. Easier SSL/HTTPS
```
Development:
  HTTPS for 5173 ─┐
  HTTPS for 3000 ─┼─→ Multiple certificates
  WSS for 3001   ─┘

Production:
  HTTPS for 3001 ──→ Single certificate
  WSS automatic
```

### 4. Resource Efficiency
```
Development:
  Vite process      ~200 MB
  Backend process   ~150 MB
  ─────────────────────────
  Total:            ~350 MB

Production:
  Single process    ~150 MB
  ─────────────────────────
  Total:            ~150 MB
```

## Summary

| Aspect | Development | Production |
|--------|------------|-----------|
| **Processes** | 2 (Vite + Express) | 1 (Express) |
| **Ports** | 2-3 (5173, 3000, 3001) | 1 (3001) |
| **Frontend** | Vite dev server | Static files |
| **Hot Reload** | ✅ Yes | ❌ No |
| **CORS** | ⚠️ Required | ✅ Not needed |
| **SSL Setup** | ⚠️ Complex | ✅ Simple |
| **Resource Use** | ⚠️ Higher | ✅ Lower |
| **Debugging** | ✅ Better | ⚠️ Production logs |
| **Deployment** | ❌ Not suitable | ✅ Production ready |

## Conclusion

The LiveLink Docker architecture successfully implements a **unified production deployment** where:

1. ✅ **Single Dockerfile** builds both frontend and backend
2. ✅ **Single container** runs on one port (3001)
3. ✅ **Backend serves frontend** static files
4. ✅ **Same origin** eliminates CORS complexity
5. ✅ **Production optimized** for efficiency and simplicity

This architecture pattern is ideal for:
- Small to medium applications
- Simplified deployments
- Single-host deployments
- Cost-effective hosting
- Unified SSL/TLS setup

For microservices or large-scale deployments, you might consider:
- Separate frontend and backend containers
- CDN for static assets
- Load balancers
- Multiple replicas

See [DOCKER_ARCHITECTURE.md](./DOCKER_ARCHITECTURE.md) for implementation details.
