// Local-only WebRTC implementation for demo purposes
// This simulates video sessions without requiring a signaling server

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

export class LocalRoom implements Room {
  public id: string;
  public participants: Participant[] = [];
  public localParticipant: Participant | null = null;
  public localStream: MediaStream | null = null;
  
  private userId: string;
  private displayName: string;
  private isHost: boolean;

  // Event handlers
  onParticipantJoined?: (participant: Participant) => void;
  onParticipantLeft?: (participant: Participant) => void;
  onTrackAdded?: (track: Track, participant: Participant) => void;
  onTrackRemoved?: (track: Track, participant: Participant) => void;
  onLocalStreamChanged?: (stream: MediaStream | null) => void;

  constructor(sessionId: string, userId: string, displayName: string, isHost: boolean = false) {
    this.id = sessionId;
    this.userId = userId;
    this.displayName = displayName;
    this.isHost = isHost;
  }

  async join(localMedia: MediaStream): Promise<void> {
    console.log(`Joining local room ${this.id} as ${this.displayName}`);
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

    // Simulate joining - in a real app, this would connect to other participants
    // For now, we'll just add some mock participants for demonstration
    if (this.isHost) {
      // Add some mock participants after a delay to simulate others joining
      setTimeout(() => {
        this.simulateMockParticipants();
      }, 2000);
    }
  }

  private simulateMockParticipants(): void {
    // Add a few mock participants for demonstration
    const mockParticipants = [
      { id: 'mock_1', displayName: 'Demo User 1', isHost: false },
      { id: 'mock_2', displayName: 'Demo User 2', isHost: false }
    ];

    mockParticipants.forEach((mockUser, index) => {
      setTimeout(() => {
        const participant: Participant = {
          ...mockUser,
          tracks: []
        };
        
        this.participants.push(participant);
        this.onParticipantJoined?.(participant);
      }, (index + 1) * 3000); // Stagger joins
    });
  }

  async addTrack(track: MediaStreamTrack): Promise<void> {
    if (this.localStream) {
      this.localStream.addTrack(track);
    }
  }

  async removeTrack(trackId: string): Promise<void> {
    if (this.localStream) {
      const track = this.localStream.getTracks().find(t => t.id === trackId);
      if (track) {
        track.stop();
        this.localStream.removeTrack(track);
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
    
    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    // Clear participants
    this.participants = [];
    this.localParticipant = null;
  }

  getRemoteStream(userId: string): MediaStream | undefined {
    // In a real implementation, this would return the actual remote stream
    // For local demo, we return undefined since we don't have real remote streams
    return undefined;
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

  const room = new LocalRoom(sessionId, userId, displayName, isHost);
  await room.join(localMedia);
  
  return room;
}

export default { joinRoom, getUserMedia, LocalRoom };
