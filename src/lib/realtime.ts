// Real WebRTC implementation with peer-to-peer communication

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

export class WebRTCRoom implements Room {
  public id: string;
  public participants: Participant[] = [];
  public localParticipant: Participant | null = null;
  public localStream: MediaStream | null = null;
  
  private ws: WebSocket | null = null;
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private remoteStreams: Map<string, MediaStream> = new Map();
  private userId: string;
  private displayName: string;
  private isHost: boolean;

  // Event handlers
  onParticipantJoined?: (participant: Participant) => void;
  onParticipantLeft?: (participant: Participant) => void;
  onTrackAdded?: (track: Track, participant: Participant) => void;
  onTrackRemoved?: (track: Track, participant: Participant) => void;
  onLocalStreamChanged?: (stream: MediaStream | null) => void;

  // ICE servers for STUN/TURN
  private iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  constructor(sessionId: string, userId: string, displayName: string, isHost: boolean = false) {
    this.id = sessionId;
    this.userId = userId;
    this.displayName = displayName;
    this.isHost = isHost;
  }

  async join(localMedia: MediaStream): Promise<void> {
    console.log(`Joining room ${this.id} as ${this.displayName}`);
    this.localStream = localMedia;
    
    // Create local participant
    this.localParticipant = {
      id: this.userId,
      displayName: this.displayName,
      isHost: this.isHost,
      tracks: []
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

    // Connect to signaling server with timeout and retry
    let retries = 3;
    while (retries > 0) {
      try {
        await this.connectSignaling();
        break;
      } catch (error) {
        retries--;
        console.warn(`Signaling connection failed, ${retries} retries left`, error);
        if (retries === 0) {
          throw new Error('Failed to connect to signaling server after multiple attempts');
        }
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    // Join the room
    this.sendSignalingMessage({
      type: 'join',
      sessionId: this.id,
      data: {
        userId: this.userId,
        displayName: this.displayName,
        isHost: this.isHost
      }
    });
  }

  private async connectSignaling(): Promise<void> {
    return new Promise((resolve, reject) => {
      // Use environment variable or default to localhost:3001 for WebSocket signaling
      const wsPort = import.meta.env.VITE_WS_PORT || '3001';
      const wsHost = import.meta.env.VITE_WS_HOST || 'localhost';
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${wsHost}:${wsPort}`;
      
      console.log(`Connecting to WebSocket signaling server at ${wsUrl}`);
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('Connected to signaling server');
        resolve();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        reject(new Error('Failed to connect to signaling server'));
      };

      this.ws.onmessage = (event) => {
        try {
          const message: SignalingMessage = JSON.parse(event.data);
          this.handleSignalingMessage(message);
        } catch (error) {
          console.error('Error parsing signaling message:', error);
        }
      };

      this.ws.onclose = () => {
        console.log('Disconnected from signaling server');
      };
    });
  }

  private async handleSignalingMessage(message: SignalingMessage): Promise<void> {
    switch (message.type) {
      case 'peer-joined':
        await this.handlePeerJoined(message.data);
        break;
      case 'peer-left':
        this.handlePeerLeft(message.data.userId);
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

  private async handlePeerJoined(peerData: any): Promise<void> {
    const { userId, displayName, isHost } = peerData;
    
    if (userId === this.userId) return; // Ignore self

    console.log(`Peer joined: ${displayName} (${userId})`);

    // Create peer connection
    const peerConnection = await this.createPeerConnection(userId);
    
    // Add local stream tracks to peer connection
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        if (this.localStream) {
          peerConnection.addTrack(track, this.localStream);
        }
      });
    }

    // Create offer if we're the host or have a lower userId (for deterministic ordering)
    const shouldCreateOffer = this.isHost || (this.userId < userId);
    
    if (shouldCreateOffer) {
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      
      this.sendSignalingMessage({
        type: 'offer',
        sessionId: this.id,
        from: this.userId,
        to: userId,
        data: offer
      });
    }

    // Add participant
    const participant: Participant = {
      id: userId,
      displayName,
      isHost,
      tracks: []
    };
    
    this.participants.push(participant);
    this.onParticipantJoined?.(participant);
  }

  private handlePeerLeft(userId: string): void {
    console.log(`Peer left: ${userId}`);

    // Close peer connection
    const peerConnection = this.peerConnections.get(userId);
    if (peerConnection) {
      peerConnection.close();
      this.peerConnections.delete(userId);
    }

    // Remove remote stream
    this.remoteStreams.delete(userId);

    // Remove participant
    const participantIndex = this.participants.findIndex(p => p.id === userId);
    if (participantIndex !== -1) {
      const participant = this.participants[participantIndex];
      this.participants.splice(participantIndex, 1);
      this.onParticipantLeft?.(participant);
    }
  }

  private async handleOffer(message: SignalingMessage): Promise<void> {
    const { from, data } = message;
    if (!from) return;

    console.log(`Received offer from: ${from}`);

    const peerConnection = await this.createPeerConnection(from);
    
    // Add local stream tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        if (this.localStream) {
          peerConnection.addTrack(track, this.localStream);
        }
      });
    }

    await peerConnection.setRemoteDescription(data);
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);

    this.sendSignalingMessage({
      type: 'answer',
      sessionId: this.id,
      from: this.userId,
      to: from,
      data: answer
    });
  }

  private async handleAnswer(message: SignalingMessage): Promise<void> {
    const { from, data } = message;
    if (!from) return;

    console.log(`Received answer from: ${from}`);

    const peerConnection = this.peerConnections.get(from);
    if (peerConnection) {
      await peerConnection.setRemoteDescription(data);
    }
  }

  private async handleIceCandidate(message: SignalingMessage): Promise<void> {
    const { from, data } = message;
    if (!from) return;

    const peerConnection = this.peerConnections.get(from);
    if (peerConnection && data) {
      await peerConnection.addIceCandidate(new RTCIceCandidate(data));
    }
  }

  private async createPeerConnection(peerId: string): Promise<RTCPeerConnection> {
    const peerConnection = new RTCPeerConnection({
      iceServers: this.iceServers
    });

    this.peerConnections.set(peerId, peerConnection);

    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendSignalingMessage({
          type: 'ice-candidate',
          sessionId: this.id,
          from: this.userId,
          to: peerId,
          data: event.candidate
        });
      }
    };

    // Handle remote streams
    peerConnection.ontrack = (event) => {
      console.log(`Received remote track from: ${peerId}`);
      
      const [remoteStream] = event.streams;
      this.remoteStreams.set(peerId, remoteStream);

      // Update participant tracks
      const participant = this.participants.find(p => p.id === peerId);
      if (participant) {
        const track: Track = {
          id: event.track.id,
          kind: event.track.kind as 'audio' | 'video',
          stream: remoteStream,
          userId: peerId
        };
        
        participant.tracks.push(track);
        this.onTrackAdded?.(track, participant);
      }
    };

    return peerConnection;
  }

  private sendSignalingMessage(message: SignalingMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket not connected, cannot send message:', message.type);
      // For development, we could store messages and retry when reconnected
      // or implement a fallback mechanism
    }
  }

  async addTrack(track: MediaStreamTrack): Promise<void> {
    if (this.localStream) {
      this.localStream.addTrack(track);
      
      // Add track to all existing peer connections
      this.peerConnections.forEach(peerConnection => {
        if (this.localStream) {
          peerConnection.addTrack(track, this.localStream);
        }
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
        this.peerConnections.forEach(peerConnection => {
          const sender = peerConnection.getSenders().find(s => s.track?.id === trackId);
          if (sender) {
            peerConnection.removeTrack(sender);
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
    }
  }

  async toggleVideo(enabled: boolean): Promise<void> {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach(track => {
        track.enabled = enabled;
      });
    }
  }

  async leave(): Promise<void> {
    console.log(`Leaving room: ${this.id}`);
    
    // Send leave message
    this.sendSignalingMessage({
      type: 'leave',
      sessionId: this.id,
      data: { userId: this.userId }
    });

    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    // Close all peer connections
    this.peerConnections.forEach(peerConnection => {
      peerConnection.close();
    });
    this.peerConnections.clear();

    // Close WebSocket
    if (this.ws) {
      this.ws.close();
      this.ws = null;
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
    throw new Error('Failed to access camera/microphone');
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
