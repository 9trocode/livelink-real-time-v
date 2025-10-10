export interface User {
  id: string;
  displayName: string;
}

export interface Session {
  id: string;
  hostId: string;
  type: 'public' | 'private' | 'mock';
  status: 'waiting' | 'live' | 'ended';
  participants: string; // JSON stringified array of participant IDs
  inviteCode?: string;
  mockConfig?: string; // JSON stringified mock configuration
  createdAt: number;
  title: string;
  description?: string;
  maxParticipants: number;
}

export interface Invite {
  sessionId: string;
  code: string;
  used: number;
  createdAt: number;
}

export interface MockConfig {
  roles: string[];
  timer: number; // seconds
}

export interface JWTPayload extends User {
  iat?: number;
  exp?: number;
}