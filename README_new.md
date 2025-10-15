# EchoLive - Real-time Video Platform

EchoLive is a modern, real-time video conferencing platform built with React, TypeScript, and Express. It supports public sessions, private invite-only meetings, and mock interview sessions with note-taking capabilities.

## Features

- **Guest Authentication**: No registration required - just enter a display name to start
- **Multiple Session Types**:
  - **Public Sessions**: Open to anyone, discoverable in the public directory
  - **Private Sessions**: Invite-only with unique access codes
  - **Mock Interviews**: Timed 1-on-1 sessions with role assignments and note-taking
- **Real-time Communication**: Built with Cloudflare RealtimeKit integration
- **Responsive Design**: Works seamlessly across desktop and mobile devices
- **Modern UI**: Clean, professional interface built with Tailwind CSS and shadcn/ui

## Tech Stack

### Frontend
- **React 19** with TypeScript
- **Tailwind CSS** for styling
- **shadcn/ui** components
- **Vite** for development and building
- **Phosphor Icons** for iconography

### Backend
- **Express.js** with TypeScript
- **SQLite** with better-sqlite3 for data persistence
- **JWT** for guest authentication
- **Cloudflare RealtimeKit** for real-time video/audio

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment**:
   ```bash
   cp .env.sample .env
   # Edit .env with your Cloudflare API keys
   ```

3. **Start development server**:
   ```bash
   npm run dev
   ```

   This runs both the backend (port 3000) and frontend (port 5173) concurrently.

4. **Open your browser** to `http://localhost:5173`

## API Endpoints

### Authentication
- `POST /auth/guest` - Create guest account with display name
- `GET /auth/verify` - Verify JWT token validity

### Sessions
- `POST /sessions` - Create a new session
- `GET /sessions/:id` - Get session details
- `POST /sessions/:id/join` - Join a session
- `POST /sessions/:id/invite` - Generate invite code for session
- `DELETE /sessions/:id` - End/delete session
- `GET /active-sessions` - List all active public sessions

## Environment Variables

```bash
# Backend Configuration
PORT=3000
JWT_SECRET=your-secure-secret-key

# Cloudflare RealtimeKit
CLOUDFLARE_API_KEY=your-cloudflare-api-key
VITE_CF_PUBLIC_KEY=your-cloudflare-public-key

# Frontend URL (for generating invite links)
FRONTEND_URL=http://localhost:5173

# Database
TEMP_DB=./db/echolive.db

# Development
NODE_ENV=development
```

## Project Structure

```
.
├── backend/                 # Express server
│   ├── api/                # API route handlers
│   │   ├── auth.ts        # Authentication endpoints
│   │   └── sessions.ts    # Session management
│   ├── realtime/          # RealtimeKit integration
│   │   └── kit.ts         # RealtimeKit wrapper
│   ├── db.ts              # Database setup and queries
│   ├── server.ts          # Express app configuration
│   └── types.ts           # TypeScript interfaces
├── src/                   # React frontend
│   ├── components/        # React components
│   ├── lib/              # Utilities and API client
│   └── ...
├── db/                   # SQLite database files
└── ...
```

## Building for Production

```bash
# Build both backend and frontend
npm run build

# Start production server
npm run start
```

## Mock Interview Mode

The mock interview mode includes:

- **Timer**: Configurable interview duration (15-60 minutes)
- **Role Assignment**: Interviewer and interviewee roles
- **Note Taking**: Built-in text editor for interview notes
- **Export**: Download notes as text file after the session

## Development

- **Backend**: `npm run backend:dev` - Runs Express server with hot reload
- **Frontend**: `npm run frontend:dev` - Runs Vite dev server
- **Both**: `npm run dev` - Runs both concurrently

## Database Schema

### Users
- `id` (TEXT PRIMARY KEY)
- `display_name` (TEXT)

### Sessions
- `id` (TEXT PRIMARY KEY)
- `host_id` (TEXT, foreign key to users.id)
- `type` (TEXT: 'public', 'private', 'mock')
- `status` (TEXT: 'waiting', 'live', 'ended')
- `participants` (TEXT, JSON array of user IDs)
- `invite_code` (TEXT, optional)
- `mock_config` (TEXT, JSON config for mock interviews)
- `created_at` (INTEGER, timestamp)
- `title` (TEXT)
- `description` (TEXT, optional)
- `max_participants` (INTEGER)

### Invites
- `session_id` (TEXT, foreign key to sessions.id)
- `code` (TEXT PRIMARY KEY)
- `used` (INTEGER, 0 or 1)
- `created_at` (INTEGER, timestamp)

## Docker Deployment

EchoLive can be deployed using Docker, which serves both frontend and backend from a single container on port 3001.

### Quick Deploy with Docker Compose

```bash
# 1. Set up environment
cp .env.example .env
# Edit .env to set JWT_SECRET

# 2. Build and start
docker compose up -d

# 3. Access application
# Visit: http://localhost:3001
```

### Architecture

The Docker container runs a single Node.js process that:
- Serves the React frontend as static files
- Provides REST API endpoints
- Handles WebSocket connections for real-time signaling
- Manages the SQLite database

All on **one port (3001)** for simplified deployment.

### Verification

```bash
# Run automated tests
./verify-docker-setup.sh

# Or test manually
curl http://localhost:3001/health
curl http://localhost:3001/
```

### Documentation

- [DOCKER_ARCHITECTURE.md](./DOCKER_ARCHITECTURE.md) - Detailed architecture explanation
- [DEPLOYMENT.md](./DEPLOYMENT.md) - Full deployment guide
- [DOCKER_QUICKSTART.md](./DOCKER_QUICKSTART.md) - Quick start guide

## Security Features

- JWT-based guest authentication with 12-hour expiration
- Rate limiting on authentication endpoints
- Input validation and sanitization
- SQL injection prevention with prepared statements
- Invite code validation for private sessions

## License

MIT License - see LICENSE file for details.