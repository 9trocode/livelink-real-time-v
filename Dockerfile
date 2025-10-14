# Multi-stage build for LiveLink application

# Stage 1: Build the application
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./
COPY vite.config.ts ./
COPY tailwind.config.js ./

# Install dependencies
RUN npm ci

# Copy source files
COPY backend ./backend
COPY src ./src
COPY index.html ./
COPY theme.json ./
COPY components.json ./

# Build backend
RUN npm run build:backend

# Build frontend
RUN npm run build:frontend

# Stage 2: Production image
FROM node:20-alpine AS production

WORKDIR /app

# Install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy built artifacts from builder
COPY --from=builder /app/dist ./dist

# Copy necessary config files
COPY backend/tsconfig.json ./backend/

# Create database directory
RUN mkdir -p /app/db

# Expose ports
# 3001 for backend WebSocket/API
# 5000 for frontend (if serving with separate server)
EXPOSE 3001

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start the backend server
CMD ["node", "dist/backend/server.js"]
