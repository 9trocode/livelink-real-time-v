# Docker Quick Start Guide

Get LiveLink running in Docker in under 5 minutes.

## Prerequisites

- Docker installed (https://docs.docker.com/get-docker/)
- Docker Compose installed (included with Docker Desktop)

## Quick Deploy

### 1. Set Environment Variables

```bash
# Create .env file
cp .env.example .env

# Generate a secure JWT secret
JWT_SECRET=$(openssl rand -base64 32)
echo "JWT_SECRET=$JWT_SECRET" >> .env
```

### 2. Build and Start

```bash
# Build and start in one command
docker-compose up -d

# Or use the Makefile
make build
make up
```

### 3. Access Application

Open your browser to:
- **Application**: http://localhost:3001

### 4. Check Health

```bash
# Using curl
curl http://localhost:3001/health

# Or using make
make health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2025-01-14T10:20:00.000Z",
  "signaling": {
    "activeSessions": 0,
    "totalParticipants": 0
  }
}
```

## Common Commands

```bash
# View logs
docker-compose logs -f
# or
make logs

# Restart service
docker-compose restart
# or
make restart

# Stop service
docker-compose down
# or
make down

# Rebuild after code changes
docker-compose up -d --build
# or
make build && make up
```

## Troubleshooting

### Port 3001 Already in Use

Change the port in `docker-compose.yml`:

```yaml
ports:
  - "8080:3001"  # Use port 8080 instead
```

Then access at http://localhost:8080

### Check Logs

```bash
docker-compose logs -f
```

### Full Reset

```bash
# Stop and remove everything
docker-compose down -v

# Rebuild from scratch
docker-compose build --no-cache
docker-compose up -d
```

## Production Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for:
- Reverse proxy setup (nginx/Caddy)
- SSL/HTTPS configuration
- Cloud deployment guides (Railway, Fly.io, AWS, etc.)
- Security best practices
- Monitoring and backups

## Environment Variables

Edit `.env` file:

```env
NODE_ENV=production
PORT=3001
WS_PORT=3001
DATABASE_PATH=/app/db/livelink.db
JWT_SECRET=your-secure-secret-here
```

## Database Backup

```bash
# Create backup
make backup

# Restore from backup
make restore
# Then enter the backup file path when prompted
```

## Need Help?

1. Check logs: `make logs`
2. Check health: `make health`
3. See full deployment guide: [DEPLOYMENT.md](./DEPLOYMENT.md)
