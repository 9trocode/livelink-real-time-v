# Docker Quick Reference

Quick reference guide for LiveLink's Docker deployment.

## TL;DR

```bash
# Deploy everything in one command
docker compose up -d

# Access at http://localhost:3001
```

## Key Facts

| Aspect | Details |
|--------|---------|
| **Architecture** | Single container, single port |
| **Port** | 3001 (HTTP + WebSocket) |
| **Frontend** | React SPA served by backend |
| **Backend** | Express.js + WebSocket |
| **Database** | SQLite (persistent volume) |
| **Build** | Multi-stage (builder + production) |

## How It Works

**In Development:**
```
Frontend (Vite) :5173 ──┐
                        ├──> Separate processes
Backend (Express) :3000 ─┘
```

**In Docker Production:**
```
Single Process :3001
├── Express serves React build (static files)
├── Express handles API routes
└── WebSocket attached to same HTTP server
```

## Common Commands

### Build & Deploy
```bash
docker compose up -d              # Start
docker compose down               # Stop
docker compose logs -f            # View logs
docker compose restart            # Restart
docker compose up -d --build      # Rebuild and start
```

### Testing
```bash
./verify-docker-setup.sh          # Verify configuration
./test-docker-integration.sh      # Full integration test
curl http://localhost:3001/health # Quick health check
```

### Standalone Docker (without compose)
```bash
# Build
docker build -t livelink .

# Run
docker run -d \
  --name livelink \
  -p 3001:3001 \
  -e JWT_SECRET=your-secret \
  -v livelink-db:/app/db \
  livelink

# Manage
docker logs -f livelink           # Logs
docker stop livelink              # Stop
docker rm livelink                # Remove
```

## Request Routing

| URL Pattern | Handler | Description |
|------------|---------|-------------|
| `/health` | API | Health check endpoint |
| `/auth/*` | API | Authentication endpoints |
| `/sessions/*` | API | Session management |
| `/assets/*` | Static | Frontend JS/CSS/images |
| `/` | Frontend | React app entry point |
| `/*` | Frontend | SPA fallback (client routing) |
| WebSocket upgrade | WS | Real-time signaling |

## File Structure in Container

```
/app/
├── dist/
│   ├── backend/
│   │   └── server.js          ← Started by Docker
│   ├── index.html             ← Served for SPA routes
│   └── assets/                ← Static files
│       ├── index-[hash].js
│       └── index-[hash].css
├── db/
│   └── livelink.db            ← Persistent volume
└── node_modules/              ← Production deps only
```

## Environment Variables

Required in `.env` or docker-compose.yml:
```env
NODE_ENV=production              # Required for static serving
PORT=3001                        # HTTP port
WS_PORT=3001                     # Must match PORT
JWT_SECRET=<your-secret>         # Required for auth
DATABASE_PATH=/app/db/livelink.db
```

## Verification Checklist

✅ **Configuration**
- Dockerfile exists with multi-stage build
- `vite.config.ts` has `emptyOutDir: false`
- Backend server has static file middleware

✅ **Runtime**
- Container starts successfully
- Health endpoint returns 200
- Frontend HTML loads
- API endpoints respond
- Single Node.js process running

## Troubleshooting

### Container won't start
```bash
docker compose logs -f           # Check logs
docker compose down -v           # Full reset
docker compose up --build        # Rebuild
```

### Port already in use
```bash
# Option 1: Stop conflicting service
sudo lsof -i :3001
kill <PID>

# Option 2: Change port in docker-compose.yml
ports:
  - "8080:3001"
```

### Frontend not loading
```bash
# Check static files exist
docker exec livelink ls -la /app/dist/

# Check NODE_ENV is production
docker exec livelink printenv NODE_ENV

# Rebuild if needed
docker compose up -d --build
```

### Database issues
```bash
# Check volume
docker volume ls
docker volume inspect livelink_livelink-db

# Reset database
docker compose down -v
docker compose up -d
```

## Performance

| Metric | Typical Value |
|--------|---------------|
| Image size | ~300-400 MB |
| Memory usage | ~100-200 MB |
| CPU usage | <5% idle, <20% active session |
| Startup time | 5-10 seconds |

## Security Checklist

- [ ] Change default `JWT_SECRET`
- [ ] Use environment variables (not hardcoded)
- [ ] Run behind reverse proxy in production
- [ ] Enable HTTPS/WSS
- [ ] Configure firewall rules
- [ ] Set up log monitoring
- [ ] Regular security updates

## Production Deployment

For production, add:
- Reverse proxy (nginx/Caddy)
- SSL/TLS certificates
- Log aggregation
- Monitoring/alerting
- Backup automation

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full guide.

## Resources

- [DOCKER_ARCHITECTURE.md](./DOCKER_ARCHITECTURE.md) - Detailed architecture
- [DEPLOYMENT.md](./DEPLOYMENT.md) - Full deployment guide
- [DOCKER_QUICKSTART.md](./DOCKER_QUICKSTART.md) - Quick start
- [DOCKER_FIX_SUMMARY.md](./DOCKER_FIX_SUMMARY.md) - Fix history

## Support

Run verification first:
```bash
./verify-docker-setup.sh
```

Check logs:
```bash
docker compose logs -f
```

Test endpoints:
```bash
# Health
curl http://localhost:3001/health

# Frontend
curl http://localhost:3001/

# API
curl http://localhost:3001/sessions
```

---

**Last Updated:** October 2025  
**Status:** ✅ Production Ready
