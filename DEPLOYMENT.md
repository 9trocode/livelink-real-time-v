# LiveLink Deployment Guide

This guide covers deploying LiveLink using Docker and Docker Compose.

## Prerequisites

- Docker (v20.10+)
- Docker Compose (v2.0+)
- At least 2GB RAM available
- Ports 80, 443, and 3001 available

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
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Check service status
docker-compose ps
```

### 4. Access the Application

- **Frontend**: http://localhost
- **Backend API**: http://localhost:3001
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
   scp -r docker-compose.yml nginx.conf .env user@server:/opt/livelink/
   ```

2. **SSH into server and start:**
   ```bash
   ssh user@server
   cd /opt/livelink
   docker-compose up -d
   ```

### SSL/HTTPS Configuration

Update `nginx.conf` to include SSL certificates:

```nginx
server {
    listen 443 ssl http2;
    server_name yourdomain.com;
    
    ssl_certificate /etc/ssl/certs/cert.pem;
    ssl_certificate_key /etc/ssl/private/key.pem;
    
    # ... rest of configuration
}
```

Mount certificates in `docker-compose.yml`:

```yaml
volumes:
  - ./dist/frontend:/usr/share/nginx/html:ro
  - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
  - /etc/letsencrypt:/etc/ssl:ro  # Add this line
```

## Standalone Docker Commands

### Backend Only

```bash
# Build
docker build -t livelink-backend .

# Run
docker run -d \
  --name livelink-backend \
  -p 3001:3001 \
  -e JWT_SECRET=your-secret-key \
  -v livelink-db:/app/db \
  livelink-backend
```

### Frontend Only (with nginx)

```bash
# Build frontend first
npm run build:frontend

# Run nginx to serve static files
docker run -d \
  --name livelink-frontend \
  -p 80:80 \
  -v ./dist/frontend:/usr/share/nginx/html:ro \
  -v ./nginx.conf:/etc/nginx/conf.d/default.conf:ro \
  nginx:alpine
```

## Docker Compose Commands

```bash
# Start services
docker-compose up -d

# Stop services
docker-compose down

# View logs
docker-compose logs -f [service-name]

# Restart a service
docker-compose restart [service-name]

# Rebuild and restart
docker-compose up -d --build

# Remove all containers and volumes
docker-compose down -v
```

## Scaling and Performance

### Horizontal Scaling

Scale the backend service:

```bash
docker-compose up -d --scale livelink-backend=3
```

Update nginx configuration for load balancing:

```nginx
upstream backend {
    server livelink-backend-1:3001;
    server livelink-backend-2:3001;
    server livelink-backend-3:3001;
}

location /api/ {
    proxy_pass http://backend;
    # ... other settings
}
```

### Resource Limits

Add resource constraints in `docker-compose.yml`:

```yaml
services:
  livelink-backend:
    deploy:
      resources:
        limits:
          cpus: '1.0'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
```

## Monitoring

### Health Checks

```bash
# Check backend health
curl http://localhost:3001/health

# Check via Docker
docker-compose exec livelink-backend wget -qO- http://localhost:3001/health
```

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f livelink-backend

# Last 100 lines
docker-compose logs --tail=100 livelink-backend
```

## Database Backup

### Backup SQLite Database

```bash
# Create backup
docker-compose exec livelink-backend sqlite3 /app/db/livelink.db ".backup '/app/db/backup.db'"

# Copy to host
docker cp livelink-backend:/app/db/backup.db ./backup-$(date +%Y%m%d).db
```

### Restore Database

```bash
# Copy backup to container
docker cp ./backup.db livelink-backend:/app/db/restore.db

# Restore
docker-compose exec livelink-backend sqlite3 /app/db/livelink.db ".restore '/app/db/restore.db'"
```

## Troubleshooting

### Containers Won't Start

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
```

### Permission Issues

```bash
# Fix volume permissions
docker-compose exec livelink-backend chown -R node:node /app/db
```

### Database Locked

```bash
# Restart backend service
docker-compose restart livelink-backend
```

## Environment Variables Reference

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | production | Node environment |
| `PORT` | 3001 | Backend server port |
| `JWT_SECRET` | (required) | JWT signing secret |
| `ALLOWED_ORIGINS` | * | CORS allowed origins |

## Security Best Practices

1. **Always change default JWT_SECRET**
2. **Use HTTPS in production** (Let's Encrypt recommended)
3. **Configure firewall rules** (only expose 80/443)
4. **Regular security updates**: `docker-compose pull && docker-compose up -d`
5. **Limit container resources** to prevent DoS
6. **Use Docker secrets** for sensitive data in production
7. **Regular database backups**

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
# Pull latest base images
docker-compose pull

# Restart with new images
docker-compose up -d
```

## Support

For issues or questions:
- Check application logs: `docker-compose logs -f`
- Review backend logs: `docker-compose logs -f livelink-backend`
- Check container status: `docker-compose ps`
