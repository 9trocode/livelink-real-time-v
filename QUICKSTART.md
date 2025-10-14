# 🚀 Quick Start Guide

## Current Status: Preview Mode

You're currently running LiveLink in **preview mode**. This means you can:
- ✅ Test your camera and microphone
- ✅ Create and manage sessions
- ✅ See the full UI
- ❌ Cannot stream video to other users (WebRTC backend not running)

## Enable Full Live Streaming

To enable multi-user video streaming, you need to start the backend WebRTC signaling server.

### Step 1: Open Terminal
Open a terminal in this workspace (or your local terminal if running locally)

### Step 2: Run the Development Server
```bash
npm run dev
```

This single command will start:
- **Frontend** (Vite dev server) on `http://localhost:5173`
- **Backend** (Express + WebSocket signaling) on `http://localhost:3000`
- **WebSocket Server** on `ws://localhost:3001`

### Step 3: Test It Works
1. The banner in the app should turn green showing "Backend Connected"
2. Open the app in two different browser windows/tabs
3. Create a session in one window
4. Join the same session from the other window
5. You should see each other's video streams!

## What Does the Backend Do?

The backend provides:
- **WebRTC Signaling**: Helps browsers establish peer-to-peer video connections
- **Session Management**: Tracks active sessions and participants
- **Connection Coordination**: Manages ICE candidates and SDP offers/answers

## Troubleshooting

### Backend Won't Start
- Make sure port 3000 and 3001 are not already in use
- Try: `npm run kill` to kill any processes on port 5000
- Check if all dependencies are installed: `npm install`

### Can't See Other Users
- Check the browser console for WebRTC errors
- Make sure both users have granted camera/microphone permissions
- Try the "Debug" tab in the app to see connection status

### Port Already in Use
If you see "port already in use" errors:
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9

# Kill process on port 3001
lsof -ti:3001 | xargs kill -9

# Then try again
npm run dev
```

## Architecture Overview

```
┌─────────────────┐         ┌──────────────────┐
│   Browser 1     │         │    Browser 2     │
│   (User A)      │         │    (User B)      │
└────────┬────────┘         └────────┬─────────┘
         │                           │
         │  WebSocket Signaling      │
         │         (SDP/ICE)         │
         │                           │
         └────────┬──────────────────┘
                  │
         ┌────────▼────────┐
         │  Backend Server │
         │  (port 3000)    │
         │                 │
         │  - Express API  │
         │  - WebSocket    │
         │    Signaling    │
         └─────────────────┘
```

Once signaling is complete, video/audio flows directly between browsers (P2P).

## Next Steps

After starting the backend:
1. Test with a friend or multiple browser tabs
2. Try different session types (public, private, mock interview)
3. Experiment with moderator controls
4. Check out screen sharing

Happy streaming! 🎥
