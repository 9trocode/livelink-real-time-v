# Docker Build Fix - Module Not Found Error

## Problem
The Docker build was failing with the following error at runtime:
```
Cannot find module '/app/dist/backend/server.js'
```

## Root Causes

### 1. Missing `@types/node` Dependency
The backend's `tsconfig.json` explicitly requires Node.js type definitions:
```json
{
  "compilerOptions": {
    "types": ["node"]
  }
}
```

However, `@types/node` was not explicitly listed in `package.json`. While it was available as a transitive dependency locally, this is unreliable in Docker builds where the TypeScript compilation may fail silently.

### 2. Vite Clearing Build Directory
The build process runs in this order:
1. `npm run build:backend` - Compiles TypeScript to `dist/backend/`
2. `npm run build:frontend` - Builds React app with Vite

By default, Vite clears the entire `dist` directory before building, which deleted the backend artifacts that were just created in step 1.

## Solution

### Change 1: Add `@types/node` to `devDependencies`
**File:** `package.json`

Added explicit dependency to ensure reliable TypeScript compilation:
```json
"devDependencies": {
  "@types/node": "^22.18.8",
  ...
}
```

### Change 2: Configure Vite to Preserve Backend Artifacts
**File:** `vite.config.ts`

Added build configuration to prevent Vite from clearing the dist directory:
```typescript
export default defineConfig({
  // ... other config
  build: {
    // Don't clear dist directory - backend files are already there
    emptyOutDir: false
  }
});
```

## Verification

The fix has been verified with the following tests:

1. ✅ `@types/node` is explicitly in devDependencies
2. ✅ Backend compiles successfully to `dist/backend/server.js`
3. ✅ Frontend builds successfully to `dist/index.html` and `dist/assets/`
4. ✅ Backend artifacts are preserved after frontend build
5. ✅ Production server starts successfully
6. ✅ Health endpoint returns expected response
7. ✅ Frontend is served correctly

## Docker Build Flow

With these fixes, the Docker build now works correctly:

```
Stage 1: Builder
├── Install dependencies (includes @types/node in devDependencies)
├── Build backend → dist/backend/server.js
└── Build frontend → dist/index.html, dist/assets/
    (backend files preserved with emptyOutDir: false)

Stage 2: Production
├── Copy dist/ from builder
├── Install production dependencies only
└── Start: node dist/backend/server.js ✅
```

## Testing the Fix Locally

To verify the fix works:

```bash
# Clean build
rm -rf dist node_modules
npm install --legacy-peer-deps

# Build
npm run build

# Verify artifacts exist
ls -lh dist/backend/server.js  # Should exist
ls -lh dist/index.html          # Should exist

# Test server
NODE_ENV=production PORT=3001 WS_PORT=3001 node dist/backend/server.js
# Should start successfully

# Test endpoints
curl http://localhost:3001/health   # Should return {"status":"healthy"}
curl http://localhost:3001/         # Should return HTML
```

## Files Changed

1. `package.json` - Added `@types/node` to devDependencies
2. `package-lock.json` - Updated with new dependency
3. `vite.config.ts` - Added `build.emptyOutDir: false`
