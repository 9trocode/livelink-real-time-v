// WebRTC-based real-time video streaming implementation
// Uses WebSocket signaling server for peer coordination

export interface Track {
  id: string;
  kind: 'audio' | 'video';
  stream: MediaStream;
  userId: string;
}

export interface Participant {
  id: string;
  displayName: string;
  isHost: boolean;
  tracks: Track[];
  isMuted?: boolean;
  hasVideo?: boolean;
  stream?: MediaStream;
}

export interface Room {
  id: string;
  participants: Participant[];
  localParticipant: Participant | null;
  localStream: MediaStream | null;
  
  // Event handlers
  onParticipantJoined?: (participant: Participant) => void;
  onParticipantLeft?: (participant: Participant) => void;
  onTrackAdded?: (track: Track, participant: Participant) => void;
  onTrackRemoved?: (track: Track, participant: Participant) => void;
  onLocalStreamChanged?: (stream: MediaStream | null) => void;
  onRemoteStreamChanged?: (userId: string, stream: MediaStream | null) => void;
  
  // Methods
  addTrack: (track: MediaStreamTrack) => Promise<void>;
  removeTrack: (trackId: string) => Promise<void>;
  leave: () => Promise<void>;
  toggleAudio: (enabled: boolean) => Promise<void>;
  toggleVideo: (enabled: boolean) => Promise<void>;
  getRemoteStream: (userId: string) => MediaStream | undefined;
}

interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'join' | 'leave' | 'peer-joined' | 'peer-left';
  data?: any;
  from?: string;
  to?: string;
  sessionId: string;
}

interface PeerConnection {
  pc: RTCPeerConnection;
  userId: string;
  stream?: MediaStream;
}

export class WebRTCRoom implements Room {
  public id: string;
  public participants: Participant[] = [];
  public localParticipant: Participant | null = null;
  public localStream: MediaStream | null = null;
  
  private userId: string;
  private displayName: string;
  private isHost: boolean;
  private ws: WebSocket | null = null;
  private peerConnections: Map<string, PeerConnection> = new Map();
  private remoteStreams: Map<string, MediaStream> = new Map();

  // Event handlers
  onParticipantJoined?: (participant: Participant) => void;
  onParticipantLeft?: (participant: Participant) => void;
  onTrackAdded?: (track: Track, participant: Participant) => void;
  onTrackRemoved?: (track: Track, participant: Participant) => void;
  onLocalStreamChanged?: (stream: MediaStream | null) => void;
  onRemoteStreamChanged?: (userId: string, stream: MediaStream | null) => void;

  constructor(sessionId: string, userId: string, displayName: string, isHost: boolean = false) {
    this.id = sessionId;
    this.userId = userId;
    this.displayName = displayName;
    this.isHost = isHost;
  }

  private getSignalingServerUrl(): string {
    // In development, try to connect to local backend
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'ws://localhost:3001';
    }
    
    // For other environments, construct WebSocket URL based on current host
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    const port = window.location.port ? ':3001' : ':3001';
    return `${protocol}//${host}${port}`;
  }

  async join(localMedia: MediaStream): Promise<void> {
    console.log(`Joining WebRTC room ${this.id} as ${this.displayName}`);
    this.localStream = localMedia;
    
    // Create local participant
    this.localParticipant = {
      id: this.userId,
      displayName: this.displayName,
      isHost: this.isHost,
      tracks: [],
      isMuted: false,
      hasVideo: true,
      stream: localMedia
    };

    // Add local tracks
    localMedia.getTracks().forEach(track => {
      if (this.localParticipant) {
        this.localParticipant.tracks.push({
          id: track.id,
          kind: track.kind as 'audio' | 'video',
          stream: localMedia,
          userId: this.userId
        });
      }
    });

    // Connect to signaling server
    await this.connectSignaling();
  }

  private async connectSignaling(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.getSignalingServerUrl());
        
        this.ws.onopen = () => {
          console.log('Connected to signaling server');
          // Join the session
          this.sendSignalingMessage({
            type: 'join',
            sessionId: this.id,
            data: {
              userId: this.userId,
              displayName: this.displayName,
              isHost: this.isHost
            }
          });
          resolve();
        };

        this.ws.onmessage = (event) => {
          const message: SignalingMessage = JSON.parse(event.data);
          this.handleSignalingMessage(message);
        };

        this.ws.onclose = () => {
          console.log('Disconnected from signaling server');
          // Attempt to reconnect after 3 seconds
          setTimeout(() => {
            if (this.localStream) {
              this.connectSignaling().catch(console.error);
            }
          }, 3000);
        };

        this.ws.onerror = (error) => {
          console.error('Signaling server error:', error);
          reject(error);
        };

        // Timeout after 5 seconds to resolve faster for development
        setTimeout(() => {
          if (this.ws?.readyState !== WebSocket.OPEN) {
            console.warn('Signaling server not available, running in local mode');
            // Still resolve to allow local video preview
            resolve();
          }
        }, 5000);
      } catch (error) {
        console.warn('Failed to connect to signaling server, running in local mode:', error);
        // Resolve anyway to allow local preview
        resolve();
      }
    });
  }

  private sendSignalingMessage(message: SignalingMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  private async handleSignalingMessage(message: SignalingMessage): Promise<void> {
    switch (message.type) {
      case 'peer-joined':
        await this.handlePeerJoined(message.data);
        break;
      case 'peer-left':
        this.handlePeerLeft(message.data);
        break;
      case 'offer':
        await this.handleOffer(message);
        break;
      case 'answer':
        await this.handleAnswer(message);
        break;
      case 'ice-candidate':
        await this.handleIceCandidate(message);
        break;
    }
  }

  private async handlePeerJoined(data: { userId: string; displayName: string; isHost: boolean }): Promise<void> {
    const { userId, displayName, isHost } = data;
    
    console.log(`Peer joined: ${displayName} (${userId})`);
    
    // Create participant
    const participant: Participant = {
      id: userId,
      displayName,
      isHost,
      tracks: [],
      isMuted: false,
      hasVideo: true
    };
    
    this.participants.push(participant);
    this.onParticipantJoined?.(participant);
    
    // Create peer connection and send offer
    await this.createPeerConnection(userId);
    await this.createOffer(userId);
  }

  private handlePeerLeft(data: { userId: string }): void {
    const { userId } = data;
    
    console.log(`Peer left: ${userId}`);
    
    // Remove participant
    const participantIndex = this.participants.findIndex(p => p.id === userId);
    if (participantIndex !== -1) {
      const participant = this.participants[participantIndex];
      this.participants.splice(participantIndex, 1);
      this.onParticipantLeft?.(participant);
    }
    
    // Clean up peer connection
    const peerConnection = this.peerConnections.get(userId);
    if (peerConnection) {
      peerConnection.pc.close();
      this.peerConnections.delete(userId);
    }
    
    // Remove remote stream
    const remoteStream = this.remoteStreams.get(userId);
    if (remoteStream) {
      this.remoteStreams.delete(userId);
      this.onRemoteStreamChanged?.(userId, null);
    }
  }

  private async createPeerConnection(userId: string): Promise<RTCPeerConnection> {
    const config: RTCConfiguration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };
    
    const pc = new RTCPeerConnection(config);
    
    // Add local stream tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream!);
      });
    }
    
    // Handle remote stream
    pc.ontrack = (event) => {
      console.log(`Received remote track from ${userId}`);
      const [remoteStream] = event.streams;
      this.remoteStreams.set(userId, remoteStream);
      
      // Update participant with stream
      const participant = this.participants.find(p => p.id === userId);
      if (participant) {
        participant.stream = remoteStream;
        this.onRemoteStreamChanged?.(userId, remoteStream);
      }
    };
    
    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendSignalingMessage({
          type: 'ice-candidate',
          sessionId: this.id,
          from: this.userId,
          to: userId,
          data: event.candidate
        });
      }
    };
    
    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      console.log(`Peer connection state with ${userId}: ${pc.connectionState}`);
    };
    
    this.peerConnections.set(userId, { pc, userId });
    return pc;
  }

  private async createOffer(userId: string): Promise<void> {
    const peerConnection = this.peerConnections.get(userId);
    if (!peerConnection) return;
    
    try {
      const offer = await peerConnection.pc.createOffer();
      await peerConnection.pc.setLocalDescription(offer);
      
      this.sendSignalingMessage({
        type: 'offer',
        sessionId: this.id,
        from: this.userId,
        to: userId,
        data: offer
      });
    } catch (error) {
      console.error('Error creating offer:', error);
    }
  }

  private async handleOffer(message: SignalingMessage): Promise<void> {
    const { from, data } = message;
    if (!from) return;
    
    let peerConnection = this.peerConnections.get(from);
    if (!peerConnection) {
      const pc = await this.createPeerConnection(from);
      peerConnection = this.peerConnections.get(from)!;
    }
    
    try {
      await peerConnection.pc.setRemoteDescription(data);
      const answer = await peerConnection.pc.createAnswer();
      await peerConnection.pc.setLocalDescription(answer);
      
      this.sendSignalingMessage({
        type: 'answer',
        sessionId: this.id,
        from: this.userId,
        to: from,
        data: answer
      });
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  }

  private async handleAnswer(message: SignalingMessage): Promise<void> {
    const { from, data } = message;
    if (!from) return;
    
    const peerConnection = this.peerConnections.get(from);
    if (!peerConnection) return;
    
    try {
      await peerConnection.pc.setRemoteDescription(data);
    } catch (error) {
      console.error('Error handling answer:', error);
    }
  }

  private async handleIceCandidate(message: SignalingMessage): Promise<void> {
    const { from, data } = message;
    if (!from) return;
    
    const peerConnection = this.peerConnections.get(from);
    if (!peerConnection) return;
    
    try {
      await peerConnection.pc.addIceCandidate(data);
    } catch (error) {
      console.error('Error handling ICE candidate:', error);
    }
  }

  async addTrack(track: MediaStreamTrack): Promise<void> {
    if (this.localStream) {
      this.localStream.addTrack(track);
      
      // Add to all peer connections
      this.peerConnections.forEach(({ pc }) => {
        pc.addTrack(track, this.localStream!);
      });
    }
  }

  async removeTrack(trackId: string): Promise<void> {
    if (this.localStream) {
      const track = this.localStream.getTracks().find(t => t.id === trackId);
      if (track) {
        track.stop();
        this.localStream.removeTrack(track);
        
        // Remove from all peer connections
        this.peerConnections.forEach(({ pc }) => {
          const sender = pc.getSenders().find(s => s.track === track);
          if (sender) {
            pc.removeTrack(sender);
          }
        });
      }
    }
  }

  async toggleAudio(enabled: boolean): Promise<void> {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(track => {
        track.enabled = enabled;
      });
      
      if (this.localParticipant) {
        this.localParticipant.isMuted = !enabled;
      }
    }
  }

  async toggleVideo(enabled: boolean): Promise<void> {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach(track => {
        track.enabled = enabled;
      });
      
      if (this.localParticipant) {
        this.localParticipant.hasVideo = enabled;
      }
    }
  }

  async leave(): Promise<void> {
    console.log(`Leaving room: ${this.id}`);
    
    // Send leave message
    if (this.ws) {
      this.sendSignalingMessage({
        type: 'leave',
        sessionId: this.id,
        data: { userId: this.userId }
      });
    }
    
    // Close all peer connections
    this.peerConnections.forEach(({ pc }) => {
      pc.close();
    });
    this.peerConnections.clear();
    
    // Close WebSocket
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    // Clear participants
    this.participants = [];
    this.localParticipant = null;
    this.remoteStreams.clear();
  }

  getRemoteStream(userId: string): MediaStream | undefined {
    return this.remoteStreams.get(userId);
  }
}

export async function getUserMedia(options: {
  video?: boolean;
  audio?: boolean;
} = { video: true, audio: true }): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia(options);
  } catch (error) {
    console.error('Error accessing user media:', error);
    throw new Error('Failed to access camera/microphone. Please allow camera and microphone permissions.');
  }
}

export async function joinRoom(sessionId: string, localMedia: MediaStream, userInfo?: { id: string, displayName: string, isHost?: boolean }): Promise<Room> {
  const userId = userInfo?.id || `user_${Date.now()}`;
  const displayName = userInfo?.displayName || 'Anonymous';
  const isHost = userInfo?.isHost || false;

  const room = new WebRTCRoom(sessionId, userId, displayName, isHost);
  await room.join(localMedia);
  
  return room;
}

export default { joinRoom, getUserMedia, WebRTCRoom };
