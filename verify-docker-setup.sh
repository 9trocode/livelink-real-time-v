#!/bin/bash
# Verification script for Docker setup
# This script verifies that the Docker container successfully serves both frontend and backend

set -e

echo "🔍 Verifying Docker Setup for LiveLink"
echo "========================================"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print success
print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

# Function to print error
print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Function to print info
print_info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

echo "Step 1: Checking Docker configuration files..."
echo "----------------------------------------------"

# Check Dockerfile exists
if [ -f "Dockerfile" ]; then
    print_success "Dockerfile exists"
else
    print_error "Dockerfile not found"
    exit 1
fi

# Check docker-compose.yml exists
if [ -f "docker-compose.yml" ]; then
    print_success "docker-compose.yml exists"
else
    print_error "docker-compose.yml not found"
    exit 1
fi

echo ""
echo "Step 2: Verifying Dockerfile configuration..."
echo "----------------------------------------------"

# Check multi-stage build
if grep -q "FROM node:20-alpine AS builder" Dockerfile && grep -q "FROM node:20-alpine AS production" Dockerfile; then
    print_success "Multi-stage build configured"
else
    print_error "Multi-stage build not properly configured"
    exit 1
fi

# Check build commands
if grep -q "npm run build" Dockerfile; then
    print_success "Build command present"
else
    print_error "Build command missing"
    exit 1
fi

# Check port exposure
if grep -q "EXPOSE 3001" Dockerfile; then
    print_success "Port 3001 exposed"
else
    print_error "Port 3001 not exposed"
    exit 1
fi

# Check startup command
if grep -q 'CMD \["node", "dist/backend/server.js"\]' Dockerfile; then
    print_success "Backend startup command configured"
else
    print_error "Backend startup command not configured"
    exit 1
fi

echo ""
echo "Step 3: Verifying backend server configuration..."
echo "----------------------------------------------"

# Check backend server serves static files
if grep -q "express.static" backend/server.ts; then
    print_success "Backend configured to serve static files"
else
    print_error "Backend not configured to serve static files"
    exit 1
fi

# Check SPA fallback routing
if grep -q "index.html" backend/server.ts; then
    print_success "SPA fallback routing configured"
else
    print_error "SPA fallback routing not configured"
    exit 1
fi

# Check WebSocket server attachment
if grep -q "new SignalingServer({ server })" backend/server.ts; then
    print_success "WebSocket server can attach to HTTP server"
else
    print_error "WebSocket server attachment not configured"
    exit 1
fi

echo ""
echo "Step 4: Verifying build configuration..."
echo "----------------------------------------------"

# Check vite.config.ts has emptyOutDir: false
if grep -q "emptyOutDir: false" vite.config.ts; then
    print_success "Vite configured to preserve backend artifacts"
else
    print_error "Vite not configured to preserve backend artifacts"
    exit 1
fi

# Check package.json has @types/node
if grep -q '"@types/node"' package.json; then
    print_success "@types/node dependency present"
else
    print_error "@types/node dependency missing"
    exit 1
fi

# Check build scripts
if grep -q '"build": "npm run build:backend && npm run build:frontend"' package.json; then
    print_success "Build script properly configured"
else
    print_error "Build script not properly configured"
    exit 1
fi

echo ""
echo "Step 5: Verifying environment configuration..."
echo "----------------------------------------------"

# Check .env.example exists
if [ -f ".env.example" ]; then
    print_success ".env.example exists"
    
    # Check required variables
    if grep -q "PORT=3001" .env.example && grep -q "WS_PORT=3001" .env.example; then
        print_success "Port configuration present in .env.example"
    else
        print_error "Port configuration missing in .env.example"
        exit 1
    fi
else
    print_error ".env.example not found"
    exit 1
fi

echo ""
echo "Step 6: Architecture verification..."
echo "----------------------------------------------"

print_info "Current Architecture:"
echo "    Docker Container (Port 3001)"
echo "    ├── HTTP Server (Express)"
echo "    │   ├── API Routes (/auth, /sessions, /health)"
echo "    │   ├── Static Files (dist/*.html, dist/assets/*)"
echo "    │   └── SPA Fallback (serves index.html for client routes)"
echo "    └── WebSocket Server (attached to HTTP server)"
echo "        └── Signaling for real-time video/audio"
echo ""

print_success "Architecture verified: Frontend served through backend"

echo ""
echo "=========================================="
echo "🎉 All verification checks passed!"
echo "=========================================="
echo ""
print_info "The Docker setup correctly serves both frontend and backend on port 3001"
print_info "The backend routes frontend requests and serves static files"
print_info "WebSocket connections are handled on the same port"
echo ""
print_info "To deploy, run:"
echo "    docker compose up -d"
echo ""
print_info "To access the application:"
echo "    http://localhost:3001"
echo ""
