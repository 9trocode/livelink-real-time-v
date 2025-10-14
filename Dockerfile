# Multi-stage build for LiveLink application

# Stage 1: Build the application
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies for native modules (better-sqlite3)
RUN apk add --no-cache python3 make g++

# Copy package files and workspace configuration
COPY package*.json ./
COPY tsconfig.json ./
COPY vite.config.ts ./
COPY tailwind.config.js ./
COPY components.json ./
COPY theme.json ./

# Create empty packages directory for workspace configuration
RUN mkdir -p packages

# Install dependencies (using install instead of ci due to workspaces)
RUN npm install --legacy-peer-deps

# Copy source files
COPY backend ./backend
COPY src ./src
COPY index.html ./

# Build backend and frontend
RUN npm run build

# Stage 2: Production image
FROM node:20-alpine AS production

WORKDIR /app

# Install runtime dependencies for better-sqlite3
RUN apk add --no-cache python3 make g++

# Copy package files and workspace configuration
COPY package*.json ./

# Create empty packages directory for workspace configuration
RUN mkdir -p packages

# Install only production dependencies
RUN npm install --omit=dev --legacy-peer-deps && npm cache clean --force

# Remove build dependencies to reduce image size
RUN apk del python3 make g++

# Copy built artifacts from builder
COPY --from=builder /app/dist ./dist

# Create database directory
RUN mkdir -p /app/db

# Expose ports
# 3001 for HTTP server (serves frontend + API)
# 3001 is also used for WebSocket signaling
EXPOSE 3001

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3001
ENV WS_PORT=3001
ENV DATABASE_PATH=/app/db/livelink.db

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start the backend server
CMD ["node", "dist/backend/server.js"]
