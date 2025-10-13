# LiveLink - Real-time Video Platform MVP

A full-featured video conferencing platform with guest authentication, multiple session types, and real-time capabilities including mock interview functionality.

**Experience Qualities**: 
1. **Professional** - Enterprise-grade interface that inspires confidence in video quality and security
2. **Accessible** - No registration barriers with intuitive guest access and clear navigation
3. **Versatile** - Supports multiple use cases from casual meetings to structured interview practice

**Complexity Level**: Complex Application (advanced functionality, real-time features, backend integration)
- Full-stack implementation with Express backend, SQLite database, JWT authentication, and Cloudflare RealtimeKit integration

## Essential Features

- **Guest Authentication System**
  - Functionality: Create temporary accounts with display name only, issue JWT tokens for session management
  - Purpose: Remove barriers to entry while maintaining session security
  - Trigger: Click "Get Started" or attempt to create/join session without auth
  - Progression: Landing → Name Input → JWT Creation → Dashboard Access
  - Success criteria: Users can join platform in under 10 seconds with valid authentication

- **Multi-Type Session Creation**
  - Functionality: Create public, private, or mock interview sessions with configurable settings
  - Purpose: Support different use cases from open broadcasts to private meetings to interview practice
  - Trigger: Click "Start Session" button from authenticated dashboard
  - Progression: Session Type Selection → Configuration → RealtimeKit Room Creation → Invite Link Generation
  - Success criteria: Sessions created with proper privacy controls and shareable links

- **Real-time Video Integration**
  - Functionality: WebRTC peer-to-peer video streaming with mesh network topology for up to 8 participants, automatic media track management, and real-time audio/video synchronization
  - Purpose: Enable actual video communication with professional-grade quality using browser-native WebRTC APIs
  - Trigger: Join session from dashboard or invite link
  - Progression: Media Permission → WebSocket Signaling → WebRTC Peer Connection → ICE Negotiation → Live Communication
  - Success criteria: Stable video/audio communication with sub-500ms latency and intuitive controls

- **Real-time Participant Updates & Notifications**
  - Functionality: Live participant tracking, join/leave notifications, connection status monitoring, and activity feed
  - Purpose: Keep users informed of session changes and maintain engagement through real-time awareness
  - Trigger: WebSocket connection established when viewing session or dashboard
  - Progression: Session Connect → Participant Tracking → Live Updates → Toast Notifications → Activity History
  - Success criteria: Instant notification of participant changes with 100ms response time and persistent connection monitoring

- **Mock Interview Mode**
  - Functionality: Timed sessions with role assignments, note-taking interface, and exportable transcripts
  - Purpose: Provide structured environment for interview practice with professional tools
  - Trigger: Select "Mock Interview" during session creation
  - Progression: Timer Setup → Role Assignment → Live Session → Note Taking → Export
  - Success criteria: Complete interview simulation with timing and documentation features

- **Private Session Invites**
  - Functionality: Generate one-time invite codes for private sessions with secure access validation
  - Purpose: Control session access while maintaining easy sharing
  - Trigger: Create private session or generate additional invites
  - Progression: Code Generation → Link Sharing → Code Validation → Session Access
  - Success criteria: Secure access control without complex user management

## Edge Case Handling
- **Connection Issues**: Graceful degradation with connection status indicators and reconnection attempts
- **Permission Denied**: Clear media access guidance with fallback to audio-only mode
- **Invalid Invites**: Helpful error messages with options to request new invites
- **Session Capacity**: Clear messaging when sessions reach participant limits with wait list options
- **Timer Expiry**: Automatic mock interview conclusion with note preservation and export prompts
- **WebSocket Disconnections**: Automatic reconnection with visual indicators and notification queue persistence
- **Rapid Participant Changes**: Debounced notifications to prevent spam during mass join/leave events
- **Stale Connection Detection**: Heartbeat monitoring with automatic cleanup of disconnected users

## Design Direction
The interface should feel like a blend of Zoom's reliability, Discord's accessibility, and modern design systems' visual polish - professional enough for business use yet approachable for casual interactions.

## Color Selection
Analogous (adjacent colors on color wheel) - Using blue-purple spectrum for trust and technology with warm accents for human connection.

- **Primary Color**: Professional Blue (`oklch(0.45 0.15 240)`) - Communicates reliability and video platform expertise
- **Secondary Colors**: Blue-Gray (`oklch(0.65 0.05 240)`) for supporting elements and neutral surfaces
- **Accent Color**: Warm Orange (`oklch(0.7 0.18 45)`) for call-to-action elements and live indicators
- **Foreground/Background Pairings**: 
  - Background (Pure White `oklch(1 0 0)`): Dark Blue text (`oklch(0.2 0.1 240)`) - Ratio 12.1:1 ✓
  - Card (Light Blue-Gray `oklch(0.98 0.02 240)`): Dark Blue text (`oklch(0.2 0.1 240)`) - Ratio 11.5:1 ✓
  - Primary (Professional Blue `oklch(0.45 0.15 240)`): White text (`oklch(1 0 0)`) - Ratio 8.2:1 ✓
  - Accent (Warm Orange `oklch(0.7 0.18 45)`): White text (`oklch(1 0 0)`) - Ratio 4.9:1 ✓

## Font Selection
Inter font family provides excellent readability for technical interfaces while maintaining professional appearance across all device sizes and video conferencing contexts.

- **Typographic Hierarchy**: 
  - H1 (App Title): Inter Bold/32px/tight letter spacing for main branding elements
  - H2 (Section Headers): Inter Semibold/24px/normal spacing for dashboard sections
  - H3 (Session Titles): Inter Medium/18px/normal spacing for session cards and room headers
  - Body (Interface Text): Inter Regular/16px/relaxed spacing for descriptions and controls
  - Small (Status Text): Inter Medium/14px/normal spacing for participant counts, timers, and metadata

## Animations
Purposeful animations that enhance the professional video platform experience while providing clear feedback for real-time interactions.

- **Purposeful Meaning**: Smooth state transitions for session status changes, subtle loading indicators for connection states, gentle micro-interactions for control feedback
- **Hierarchy of Movement**: Primary focus on live session indicators and video controls, secondary attention to navigation transitions and form interactions

## Component Selection
- **Components**: Dialog for session creation and authentication, Card for session displays, Tabs for dashboard navigation, Button variations for video controls, Badge for session status, Avatar for participant representation, Textarea for interview notes, Alert for notifications, Popover for participant details
- **Customizations**: Video viewport containers, participant grid layouts, timer displays, note-taking panels, invite link generators, real-time notification banners, participant counter with live updates, connection status indicators
- **States**: Session cards with live/waiting/ended states, video controls with muted/unmuted/sharing states, authentication forms with loading and error states, participant entries with connected/disconnected/reconnecting status, notification items with timestamp and dismissal actions
- **Icon Selection**: Video, Users, Lock, Globe, Clock, Note, Microphone, Monitor, UserPlus, UserMinus, WifiSlash, Warning icons from Phosphor for clear video platform semantics and real-time status communication
- **Spacing**: 16px/24px base spacing with generous padding around video elements and comfortable touch targets for mobile controls
- **Mobile**: Responsive breakpoints at 768px with stacked layouts, bottom-aligned controls for one-handed use, optimized video aspect ratios for portrait viewing, condensed notification display for smaller screens