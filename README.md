# LiveLink - Real-time Video Streaming Platform

LiveLink is a modern video streaming platform that enables users to create and join live video sessions with flexible privacy controls.

## 🎯 Current Status: Preview Mode

The application currently runs in **preview mode** within the Spark environment. This means:

✅ **What Works:**
- Session creation and management
- Camera and microphone preview/testing
- User authentication (guest and GitHub)
- Session persistence using Spark KV storage
- UI for moderator controls
- All frontend features

❌ **What Requires Backend Server:**
- Multi-user live video streaming
- Real-time WebRTC peer-to-peer connections
- Session signaling between multiple users

## 🚀 Getting Started

### In Spark Environment (Current)
The app is ready to use for:
- Testing camera/microphone functionality
- Creating and managing sessions
- Exploring the UI and features
- Local video preview

### With Backend Server (Full Functionality)
To enable live multi-user streaming:

1. Open a terminal in the workspace
2. Run: `npm run dev`
3. This starts both the frontend (Vite) and backend (WebSocket signaling server)
4. Users can now join sessions and stream video to each other

## 🎨 Features

### Session Types
- **Public Streams**: Open to anyone, discoverable in browse tab
- **Private Meetings**: Invite-only with unique codes
- **Mock Interviews**: Structured 1:1 sessions with timer and roles

### Available Features
- Real-time video and audio streaming (when backend is running)
- Screen sharing capabilities
- Session recording
- Moderator controls (mute, remove participants, lock session)
- Session notifications
- Camera/microphone testing before joining
- Dark mode with Railway-inspired design

## 🛠 Technical Stack

- **Frontend**: React + TypeScript + Vite
- **UI**: shadcn/ui components + Tailwind CSS
- **State Management**: Spark KV for persistence
- **Video**: WebRTC with native browser APIs
- **Backend**: Express + WebSocket (for signaling)
- **Database**: Spark KV storage

## 📁 Project Structure

```
src/
├── components/        # React components
│   ├── ui/           # shadcn components
│   ├── Dashboard.tsx
│   ├── SessionBrowser.tsx
│   ├── VideoSessionView.tsx
│   └── ...
├── lib/              # Utilities and services
│   ├── auth.ts       # Authentication logic
│   ├── sessions.ts   # Session management
│   └── realtime.ts   # WebRTC implementation
└── App.tsx           # Main application component
```

## 🎨 Design Philosophy

The UI follows a Railway-inspired dark theme with:
- Glassmorphic cards and overlays
- Smooth animations with framer-motion
- High contrast for accessibility
- Modern, clean typography (Cabin, Noto Serif, JetBrains Mono)

## 🔧 Development

### Preview Mode (Current)
Just open the Spark workspace - everything is pre-configured and ready to go.

### Full Development Mode
```bash
npm run dev
```

This runs:
- Frontend dev server on port 5173
- Backend WebSocket server on port 3001

## 📝 Notes

- The app uses Spark KV for data persistence - no external database required
- Sessions are stored locally per user
- Authentication supports both guest users and GitHub login
- The backend server is only needed for multi-user streaming

## 📄 License

MIT License - Copyright GitHub, Inc.
