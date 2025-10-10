// Mock RealtimeKit client for frontend
// In production, this would use the actual Cloudflare RealtimeKit SDK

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
}

export interface Room {
  id: string;
  participants: Participant[];
  localParticipant: Participant | null;
  
  // Event handlers
  onParticipantJoined?: (participant: Participant) => void;
  onParticipantLeft?: (participant: Participant) => void;
  onTrackAdded?: (track: Track, participant: Participant) => void;
  onTrackRemoved?: (track: Track, participant: Participant) => void;
  
  // Methods
  addTrack: (track: MediaStreamTrack) => Promise<void>;
  removeTrack: (trackId: string) => Promise<void>;
  leave: () => Promise<void>;
}

export class MockRealtimeKit {
  private apiKey: string;
  
  constructor(config: { apiKey: string }) {
    this.apiKey = config.apiKey;
  }
  
  async joinRoom(options: { sessionId: string }): Promise<Room> {
    console.log(`Joining RealtimeKit room: ${options.sessionId}`);
    
    // Mock room implementation
    const room: Room = {
      id: options.sessionId,
      participants: [],
      localParticipant: null,
      
      async addTrack(track: MediaStreamTrack) {
        console.log(`Adding track: ${track.kind} - ${track.id}`);
        // In a real implementation, this would publish the track to the room
      },
      
      async removeTrack(trackId: string) {
        console.log(`Removing track: ${trackId}`);
        // In a real implementation, this would unpublish the track
      },
      
      async leave() {
        console.log(`Leaving room: ${options.sessionId}`);
        // In a real implementation, this would disconnect from the room
      }
    };
    
    return room;
  }
}

export async function joinRoom(sessionId: string, localMedia: MediaStream): Promise<Room> {
  const apiKey = import.meta.env.VITE_CF_PUBLIC_KEY || 'mock-api-key';
  const kit = new MockRealtimeKit({ apiKey });
  
  const room = await kit.joinRoom({ sessionId });
  
  // Add local tracks
  const videoTracks = localMedia.getVideoTracks();
  const audioTracks = localMedia.getAudioTracks();
  
  for (const track of videoTracks) {
    await room.addTrack(track);
  }
  
  for (const track of audioTracks) {
    await room.addTrack(track);
  }
  
  return room;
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

export default { joinRoom, getUserMedia, MockRealtimeKit };