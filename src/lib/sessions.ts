import { Session } from '@/App';

export interface CreateSessionData {
  type: 'public' | 'private' | 'mock';
  title: string;
  description?: string;
  maxParticipants: number;
  mockConfig?: {
    roles: string[];
    timer: number;
  };
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Helper function to get auth token from KV
const getAuthToken = async (): Promise<string | null> => {
  try {
    return await window.spark.kv.get<string>('echolive_auth_token') || null;
  } catch (error) {
    console.error('Error getting auth token:', error);
    return null;
  }
};

// Helper function to make authenticated API calls
const apiCall = async (endpoint: string, options: RequestInit = {}) => {
  const token = await getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return response.json();
};

export const sessionService = {
  async createSession(sessionData: CreateSessionData, hostId: string): Promise<Session> {
    try {
      // Create session via API
      const response = await apiCall('/sessions', {
        method: 'POST',
        body: JSON.stringify(sessionData),
      });

      const session: Session = {
        id: response.session.id,
        title: response.session.title,
        type: response.session.type,
        hostId: response.session.hostId,
        participants: response.session.participants || [hostId],
        maxParticipants: response.session.maxParticipants,
        status: response.session.status,
        createdAt: response.session.createdAt,
        inviteCode: response.session.inviteCode,
        description: response.session.description,
        mockConfig: response.session.mockConfig
      };

      // Store session locally for quick access
      await window.spark.kv.set(`local_session_${session.id}`, session);
      
      // Add to user's local sessions list
      const userSessions = await window.spark.kv.get<string[]>(`user_sessions_${hostId}`) || [];
      if (!userSessions.includes(session.id)) {
        await window.spark.kv.set(`user_sessions_${hostId}`, [...userSessions, session.id]);
      }

      return session;
    } catch (error) {
      console.error('Failed to create session:', error);
      throw error;
    }
  },

  async getSession(sessionId: string): Promise<Session | null> {
    try {
      // Try local cache first
      const cachedSession = await window.spark.kv.get<Session>(`local_session_${sessionId}`);
      if (cachedSession) {
        return cachedSession;
      }

      // Fetch from API
      const response = await apiCall(`/sessions/${sessionId}`);
      const session = response.session;
      
      // Cache locally
      await window.spark.kv.set(`local_session_${sessionId}`, session);
      
      return session;
    } catch (error) {
      console.error('Failed to get session:', error);
      return null;
    }
  },

  async joinSession(sessionId: string, userId: string, inviteCode?: string): Promise<void> {
    try {
      await apiCall(`/sessions/${sessionId}/join`, {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      });

      // Update local cache
      const session = await this.getSession(sessionId);
      if (session && !session.participants.includes(userId)) {
        const updatedSession = {
          ...session,
          participants: [...session.participants, userId],
          status: 'live' as const
        };
        await window.spark.kv.set(`local_session_${sessionId}`, updatedSession);
        
        // Add to user's sessions
        const userSessions = await window.spark.kv.get<string[]>(`user_sessions_${userId}`) || [];
        if (!userSessions.includes(sessionId)) {
          await window.spark.kv.set(`user_sessions_${userId}`, [...userSessions, sessionId]);
        }
      }
    } catch (error) {
      console.error('Failed to join session:', error);
      throw error;
    }
  },

  async endSession(sessionId: string): Promise<void> {
    try {
      await apiCall(`/sessions/${sessionId}`, {
        method: 'DELETE',
      });

      // Update local cache
      const session = await window.spark.kv.get<Session>(`local_session_${sessionId}`);
      if (session) {
        const updatedSession = { ...session, status: 'ended' as const };
        await window.spark.kv.set(`local_session_${sessionId}`, updatedSession);
      }
    } catch (error) {
      console.error('Failed to end session:', error);
      throw error;
    }
  },

  async getUserSessions(userId: string): Promise<Session[]> {
    try {
      // Get user's session IDs from local storage
      const userSessionIds = await window.spark.kv.get<string[]>(`user_sessions_${userId}`) || [];
      const sessions: Session[] = [];
      
      // Fetch each session (will use cache where available)
      for (const sessionId of userSessionIds) {
        const session = await this.getSession(sessionId);
        if (session) {
          sessions.push(session);
        }
      }
      
      // Sort by creation time (newest first)
      return sessions.sort((a, b) => {
        const aTime = typeof a.createdAt === 'number' ? a.createdAt : new Date(a.createdAt).getTime();
        const bTime = typeof b.createdAt === 'number' ? b.createdAt : new Date(b.createdAt).getTime();
        return bTime - aTime;
      });
    } catch (error) {
      console.error('Failed to get user sessions:', error);
      return [];
    }
  },

  async getActiveSessions(): Promise<Session[]> {
    try {
      const response = await apiCall('/sessions');
      return response.sessions.filter((session: Session) => 
        session.type === 'public' && session.status === 'live'
      );
    } catch (error) {
      console.error('Failed to get active sessions:', error);
      return [];
    }
  },

  // Moderator controls
  async muteParticipant(sessionId: string, participantId: string, muted: boolean): Promise<void> {
    try {
      await apiCall(`/sessions/${sessionId}/participants/${participantId}/mute`, {
        method: 'POST',
        body: JSON.stringify({ muted }),
      });
    } catch (error) {
      console.error('Failed to mute participant:', error);
      throw error;
    }
  },

  async removeParticipant(sessionId: string, participantId: string): Promise<void> {
    try {
      await apiCall(`/sessions/${sessionId}/participants/${participantId}/remove`, {
        method: 'POST',
      });
    } catch (error) {
      console.error('Failed to remove participant:', error);
      throw error;
    }
  },

  async updateSessionSettings(sessionId: string, settings: { allowParticipantVideo?: boolean; allowParticipantAudio?: boolean; lockSession?: boolean }): Promise<void> {
    try {
      await apiCall(`/sessions/${sessionId}/settings`, {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
    } catch (error) {
      console.error('Failed to update session settings:', error);
      throw error;
    }
  },

  // Helper method to create auth token for backend communication
  async createAuthToken(user: { id: string; displayName: string }): Promise<string> {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/guest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ displayName: user.displayName }),
      });

      if (!response.ok) {
        throw new Error('Failed to create auth token');
      }

      const data = await response.json();
      const token = data.token;
      
      // Store token for API calls
      await window.spark.kv.set('echolive_auth_token', token);
      
      return token;
    } catch (error) {
      console.error('Failed to create auth token:', error);
      throw error;
    }
  }
};