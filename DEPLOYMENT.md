# LiveLink Deployment Guide

This guide covers deploying LiveLink using Docker and Docker Compose.

## Architecture

LiveLink uses a unified architecture where a single Node.js server:
- Serves the React frontend as static files
- Provides REST API endpoints
- Handles WebSocket connections for real-time signaling
- Manages the SQLite database

## Prerequisites

- Docker (v20.10+)
- Docker Compose (v2.0+)
- At least 1GB RAM available
- Port 3001 available (or configure a different port)

## Quick Start

### 1. Clone and Navigate to Project

```bash
cd /path/to/spark-template
```

### 2. Configure Environment Variables

Copy the example environment file and customize it:

```bash
cp .env.example .env
```

Edit `.env` and set:
- `JWT_SECRET`: Use a secure random string (e.g., output of `openssl rand -base64 32`)

### 3. Build and Start with Docker Compose

```bash
# Build and start the service
docker-compose up -d

# View logs
docker-compose logs -f

# Check service status
docker-compose ps
```

### 4. Access the Application

- **Application**: http://localhost:3001
- **Health Check**: http://localhost:3001/health

## Production Deployment

### Build Production Image

```bash
# Build the Docker image
docker build -t livelink:latest .

# Or use docker-compose to build
docker-compose build
```

### Deploy to Production Server

1. **Copy files to server:**
   ```bash
   scp -r Dockerfile docker-compose.yml .env user@server:/opt/livelink/
   ```

2. **SSH into server and start:**
   ```bash
   ssh user@server
   cd /opt/livelink
   docker-compose up -d
   ```

### Reverse Proxy Setup (Recommended)

For production, use a reverse proxy like nginx or Caddy in front of LiveLink:

**nginx example:**
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

**Caddy example (with automatic HTTPS):**
```
yourdomain.com {
    reverse_proxy localhost:3001
}
```

## Standalone Docker Commands

### Run with Docker (without compose)

```bash
# Build
docker build -t livelink .

# Run
docker run -d \
  --name livelink \
  -p 3001:3001 \
  -e JWT_SECRET=your-secret-key \
  -e NODE_ENV=production \
  -v livelink-db:/app/db \
  livelink
```

## Docker Compose Commands

```bash
# Start service
docker-compose up -d

# Stop service
docker-compose down

# View logs
docker-compose logs -f

# Restart service
docker-compose restart

# Rebuild and restart
docker-compose up -d --build

# Remove container and volume
docker-compose down -v
```

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | production | Node environment |
| `PORT` | 3001 | Server HTTP port |
| `WS_PORT` | 3001 | WebSocket signaling port |
| `DATABASE_PATH` | /app/db/livelink.db | SQLite database path |
| `JWT_SECRET` | (required) | JWT signing secret |

### Custom Port

To run on a different port:

```bash
# Using docker-compose
# Edit docker-compose.yml:
ports:
  - "8080:8080"  # Change 3001 to desired port
environment:
  - PORT=8080
  - WS_PORT=8080
```

## Monitoring

### Health Checks

```bash
# Check application health
curl http://localhost:3001/health

# Check via Docker
docker exec livelink wget -qO- http://localhost:3001/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2025-01-14T10:20:00.000Z",
  "version": "1.0.0",
  "signaling": {
    "activeSessions": 0,
    "totalParticipants": 0
  }
}
```

### View Logs

```bash
# Follow logs
docker-compose logs -f

# Last 100 lines
docker-compose logs --tail=100

# Specific time range
docker-compose logs --since 30m
```

## Database Backup

### Backup SQLite Database

```bash
# Create backup
docker exec livelink sqlite3 /app/db/livelink.db ".backup '/app/db/backup.db'"

# Copy to host
docker cp livelink:/app/db/backup.db ./backup-$(date +%Y%m%d).db
```

### Restore Database

```bash
# Copy backup to container
docker cp ./backup.db livelink:/app/db/restore.db

# Restore
docker exec livelink sqlite3 /app/db/livelink.db ".restore '/app/db/restore.db'"

# Restart to ensure clean state
docker-compose restart
```

## Troubleshooting

### Container Won't Start

```bash
# Check logs
docker-compose logs

# Check container status
docker-compose ps

# Rebuild from scratch
docker-compose down -v
docker-compose build --no-cache
docker-compose up -d
```

### Port Already in Use

```bash
# Find process using port 3001
lsof -i :3001

# Kill the process
kill -9 <PID>

# Or change port in docker-compose.yml
```

### Build Failures

Common issues and solutions:

1. **npm install fails**: Remove node_modules and package-lock.json, then rebuild
   ```bash
   docker-compose build --no-cache
   ```

2. **better-sqlite3 compilation fails**: Ensure docker has enough memory (2GB+)

3. **Workspace errors**: Ensure packages directory is included in build context

### Permission Issues

```bash
# Fix database volume permissions
docker exec livelink chown -R node:node /app/db
```

### Database Locked

```bash
# Restart service
docker-compose restart
```

### WebSocket Connection Issues

If WebSocket connections fail:
1. Ensure PORT and WS_PORT are the same value
2. Check reverse proxy WebSocket configuration
3. Verify firewall allows WebSocket upgrades

## Performance Tuning

### Resource Limits

Add resource constraints in `docker-compose.yml`:

```yaml
services:
  livelink:
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 2G
        reservations:
          cpus: '1.0'
          memory: 1G
```

### Database Optimization

For better SQLite performance:

```bash
# Add to docker run or docker-compose environment
-e SQLITE_PRAGMA="journal_mode=WAL;synchronous=NORMAL;cache_size=10000"
```

## Security Best Practices

1. **Always change default JWT_SECRET** to a strong random value
2. **Use HTTPS in production** via reverse proxy (Let's Encrypt recommended)
3. **Configure firewall rules** to only expose necessary ports
4. **Regular security updates**: 
   ```bash
   docker-compose pull
   docker-compose up -d
   ```
5. **Limit container resources** to prevent DoS attacks
6. **Regular database backups** (automated recommended)
7. **Use Docker secrets** for sensitive data in Swarm/Kubernetes
8. **Enable rate limiting** on reverse proxy

## Updates and Maintenance

### Update Application

```bash
# Pull latest code
git pull

# Rebuild and restart
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

### Update Base Images

```bash
# Pull latest base image
docker pull node:20-alpine

# Rebuild
docker-compose build --no-cache
docker-compose up -d
```

## Cloud Deployment

### Railway

1. Connect your GitHub repository
2. Add environment variables (JWT_SECRET)
3. Railway will auto-detect Dockerfile and deploy

### Fly.io

```bash
# Install flyctl
curl -L https://fly.io/install.sh | sh

# Login
fly auth login

# Launch app
fly launch

# Set secrets
fly secrets set JWT_SECRET=your-secret-key

# Deploy
fly deploy
```

### DigitalOcean App Platform

1. Create new app from GitHub repository
2. Auto-detect Dockerfile
3. Configure environment variables
4. Deploy

### AWS ECS/Fargate

1. Push image to ECR
2. Create ECS task definition
3. Configure service with ALB
4. Set environment variables
5. Deploy

## Support

For issues or questions:
- Check application logs: `docker-compose logs -f`
- Review health endpoint: `curl http://localhost:3001/health`
- Check container status: `docker-compose ps`
