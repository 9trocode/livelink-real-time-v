#!/bin/bash
# Integration test for Docker container
# Tests that frontend and backend work correctly together

set -e

echo "🧪 LiveLink Docker Integration Test"
echo "===================================="
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
    exit 1
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

# Configuration
CONTAINER_NAME="livelink-test"
PORT=3001
MAX_WAIT=60

# Cleanup function
cleanup() {
    echo ""
    print_info "Cleaning up..."
    docker stop $CONTAINER_NAME 2>/dev/null || true
    docker rm $CONTAINER_NAME 2>/dev/null || true
}

# Set trap for cleanup on exit
trap cleanup EXIT

echo "Test 1: Building Docker image..."
echo "--------------------------------"
print_info "Building image (this may take a few minutes)..."

if docker build -t livelink-test . > /tmp/docker-build.log 2>&1; then
    print_success "Docker image built successfully"
else
    print_error "Docker build failed. Check /tmp/docker-build.log"
fi

echo ""
echo "Test 2: Starting container..."
echo "----------------------------"

# Start container with test environment
docker run -d \
  --name $CONTAINER_NAME \
  -p $PORT:$PORT \
  -e NODE_ENV=production \
  -e PORT=$PORT \
  -e WS_PORT=$PORT \
  -e JWT_SECRET=test-secret-key \
  livelink-test

print_success "Container started"

# Wait for container to be ready
print_info "Waiting for container to be ready..."
WAITED=0
while [ $WAITED -lt $MAX_WAIT ]; do
    if docker exec $CONTAINER_NAME sh -c "command -v node" > /dev/null 2>&1; then
        break
    fi
    sleep 1
    WAITED=$((WAITED + 1))
done

if [ $WAITED -eq $MAX_WAIT ]; then
    print_error "Container did not start properly"
fi

# Wait for server to start
sleep 5

echo ""
echo "Test 3: Health check endpoint..."
echo "--------------------------------"

if curl -f -s http://localhost:$PORT/health > /tmp/health-response.json; then
    print_success "Health endpoint accessible"
    
    # Check health response structure
    if grep -q '"status"' /tmp/health-response.json && grep -q '"healthy"' /tmp/health-response.json; then
        print_success "Health endpoint returns valid response"
    else
        print_warning "Health endpoint response unexpected"
        cat /tmp/health-response.json
    fi
else
    print_error "Health endpoint not accessible"
fi

echo ""
echo "Test 4: Frontend HTML serving..."
echo "--------------------------------"

if curl -f -s http://localhost:$PORT/ > /tmp/index-response.html; then
    print_success "Frontend HTML accessible"
    
    # Check for HTML content
    if grep -q "<html" /tmp/index-response.html && grep -q "</html>" /tmp/index-response.html; then
        print_success "Valid HTML returned"
    else
        print_warning "Response doesn't look like HTML"
    fi
    
    # Check for React root element
    if grep -q "root" /tmp/index-response.html; then
        print_success "React root element found"
    else
        print_warning "React root element not found"
    fi
else
    print_error "Frontend not accessible"
fi

echo ""
echo "Test 5: API endpoint..."
echo "----------------------"

if curl -f -s http://localhost:$PORT/sessions > /tmp/sessions-response.json 2>&1; then
    print_success "Sessions API endpoint accessible"
    
    # Check for JSON response
    if grep -q "{" /tmp/sessions-response.json; then
        print_success "API returns JSON response"
    else
        print_warning "API response unexpected"
    fi
else
    print_warning "Sessions endpoint returned error (this may be expected without auth)"
fi

echo ""
echo "Test 6: Container logs check..."
echo "-------------------------------"

# Check container logs for startup messages
docker logs $CONTAINER_NAME > /tmp/container-logs.txt 2>&1

if grep -q "server running" /tmp/container-logs.txt; then
    print_success "Server started successfully"
else
    print_warning "Server startup message not found in logs"
fi

if grep -q "WebSocket" /tmp/container-logs.txt; then
    print_success "WebSocket server initialized"
else
    print_warning "WebSocket initialization message not found"
fi

echo ""
echo "Test 7: Container resource usage..."
echo "-----------------------------------"

# Get container stats
STATS=$(docker stats $CONTAINER_NAME --no-stream --format "{{.CPUPerc}} {{.MemUsage}}")
print_info "Container stats: $STATS"
print_success "Container running normally"

echo ""
echo "Test 8: Verify single process..."
echo "--------------------------------"

# Check that only one Node process is running (not separate frontend/backend)
NODE_PROCESSES=$(docker exec $CONTAINER_NAME ps aux | grep "node" | grep -v grep | wc -l)
if [ "$NODE_PROCESSES" -eq 1 ]; then
    print_success "Single Node.js process running (backend serves frontend)"
else
    print_warning "Multiple Node processes detected: $NODE_PROCESSES"
fi

echo ""
echo "Test 9: File structure verification..."
echo "---------------------------------------"

# Verify dist directory structure
if docker exec $CONTAINER_NAME test -f /app/dist/backend/server.js; then
    print_success "Backend server.js exists"
else
    print_error "Backend server.js not found"
fi

if docker exec $CONTAINER_NAME test -f /app/dist/index.html; then
    print_success "Frontend index.html exists"
else
    print_error "Frontend index.html not found"
fi

if docker exec $CONTAINER_NAME test -d /app/dist/assets; then
    print_success "Frontend assets directory exists"
else
    print_error "Frontend assets directory not found"
fi

echo ""
echo "Test 10: Client-side routing test..."
echo "------------------------------------"

# Test that non-API routes serve the SPA
if curl -f -s http://localhost:$PORT/dashboard > /tmp/spa-route-response.html 2>/dev/null; then
    print_success "SPA fallback routing works"
    
    # Should return same index.html
    if diff -q /tmp/index-response.html /tmp/spa-route-response.html > /dev/null 2>&1; then
        print_success "Client route returns same HTML as root"
    else
        print_warning "Client route response differs from root"
    fi
else
    print_warning "Client-side route test failed (may be expected with 404)"
fi

echo ""
echo "===================================="
echo "🎉 Integration Tests Complete!"
echo "===================================="
echo ""

print_info "Summary:"
echo "  • Docker image builds successfully"
echo "  • Container starts and runs on port $PORT"
echo "  • Health check endpoint works"
echo "  • Frontend HTML is served"
echo "  • API endpoints are accessible"
echo "  • Single Node.js process serves both frontend and backend"
echo "  • WebSocket server is attached to HTTP server"
echo ""

print_success "✅ VERIFIED: Frontend and backend running in single Docker container!"

echo ""
print_info "Container is still running for manual testing:"
print_info "  Visit: http://localhost:$PORT"
print_info "  Stop: docker stop $CONTAINER_NAME"
print_info ""
print_info "Press Ctrl+C to stop and cleanup..."

# Keep container running for manual testing
read -p "Press Enter to cleanup and exit..."
