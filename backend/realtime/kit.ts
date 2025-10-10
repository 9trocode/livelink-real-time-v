// Mock RealtimeKit implementation for development
// In production, this would use the actual Cloudflare RealtimeKit SDK

export interface RealtimeKitConfig {
  apiKey: string;
}

export interface Room {
  id: string;
  name: string;
  status: 'active' | 'inactive';
}

export class RealtimeKit {
  private apiKey: string;
  
  constructor(config: RealtimeKitConfig) {
    this.apiKey = config.apiKey;
  }
  
  async createRoom(options: { name: string }): Promise<Room> {
    // Mock implementation - in production this would make actual API calls
    console.log(`Creating RealtimeKit room: ${options.name}`);
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Mock room creation
    const room: Room = {
      id: `room_${Date.now()}`,
      name: options.name,
      status: 'active'
    };
    
    console.log(`RealtimeKit room created:`, room);
    return room;
  }
  
  async deleteRoom(roomId: string): Promise<void> {
    console.log(`Deleting RealtimeKit room: ${roomId}`);
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    console.log(`RealtimeKit room deleted: ${roomId}`);
  }
  
  async getRoomInfo(roomId: string): Promise<Room | null> {
    console.log(`Getting RealtimeKit room info: ${roomId}`);
    
    // Mock implementation - always return active room for demo
    return {
      id: roomId,
      name: roomId,
      status: 'active'
    };
  }
}

export function createRealtimeKit(): RealtimeKit {
  const apiKey = process.env.CLOUDFLARE_API_KEY;
  
  if (!apiKey) {
    console.warn('CLOUDFLARE_API_KEY not found, using mock RealtimeKit');
  }
  
  return new RealtimeKit({ 
    apiKey: apiKey || 'mock-api-key' 
  });
}

export default RealtimeKit;