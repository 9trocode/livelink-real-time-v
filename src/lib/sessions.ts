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

// Generate unique session ID
const generateSessionId = (): string => {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Generate invite code
const generateInviteCode = (): string => {
  return Math.random().toString(36).substr(2, 8).toUpperCase();
};

export const sessionService = {
  async createSession(sessionData: CreateSessionData, hostId: string): Promise<Session> {
    try {
      const sessionId = generateSessionId();
      const inviteCode = sessionData.type === 'private' ? generateInviteCode() : undefined;
      
      const session: Session = {
        id: sessionId,
        title: sessionData.title,
        type: sessionData.type,
        hostId: hostId,
        participants: [hostId],
        maxParticipants: sessionData.maxParticipants,
        status: 'live',
        createdAt: Date.now(),
        inviteCode,
        description: sessionData.description,
        mockConfig: sessionData.mockConfig
      };

      // Store session locally
      await window.spark.kv.set(`local_session_${session.id}`, session);
      
      // Add to user's local sessions list
      const userSessions = await window.spark.kv.get<string[]>(`user_sessions_${hostId}`) || [];
      if (!userSessions.includes(session.id)) {
        await window.spark.kv.set(`user_sessions_${hostId}`, [...userSessions, session.id]);
      }

      // Add to global sessions list for public sessions
      if (session.type === 'public') {
        const globalSessions = await window.spark.kv.get<string[]>('global_public_sessions') || [];
        if (!globalSessions.includes(session.id)) {
          await window.spark.kv.set('global_public_sessions', [...globalSessions, session.id]);
        }
      }

      return session;
    } catch (error) {
      console.error('Failed to create session:', error);
      throw error;
    }
  },

  async getSession(sessionId: string): Promise<Session | null> {
    try {
      const cachedSession = await window.spark.kv.get<Session>(`local_session_${sessionId}`);
      return cachedSession || null;
    } catch (error) {
      console.error('Failed to get session:', error);
      return null;
    }
  },

  async joinSession(sessionId: string, userId: string, inviteCode?: string): Promise<void> {
    try {
      const session = await this.getSession(sessionId);
      if (!session) {
        throw new Error('Session not found');
      }

      // Check invite code for private sessions
      if (session.type === 'private' && session.inviteCode !== inviteCode) {
        throw new Error('Invalid invite code');
      }

      // Check if session is full
      if (session.participants.length >= session.maxParticipants) {
        throw new Error('Session is full');
      }

      // Check if already joined
      if (session.participants.includes(userId)) {
        return; // Already joined
      }

      // Update session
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
    } catch (error) {
      console.error('Failed to join session:', error);
      throw error;
    }
  },

  async endSession(sessionId: string): Promise<void> {
    try {
      const session = await window.spark.kv.get<Session>(`local_session_${sessionId}`);
      if (session) {
        const updatedSession = { ...session, status: 'ended' as const };
        await window.spark.kv.set(`local_session_${sessionId}`, updatedSession);
        
        // Remove from global sessions if public
        if (session.type === 'public') {
          const globalSessions = await window.spark.kv.get<string[]>('global_public_sessions') || [];
          const filteredSessions = globalSessions.filter(id => id !== sessionId);
          await window.spark.kv.set('global_public_sessions', filteredSessions);
        }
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
      
      // Fetch each session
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
      const globalSessionIds = await window.spark.kv.get<string[]>('global_public_sessions') || [];
      const sessions: Session[] = [];
      
      for (const sessionId of globalSessionIds) {
        const session = await this.getSession(sessionId);
        if (session && session.status === 'live' && session.type === 'public') {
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
      console.error('Failed to get active sessions:', error);
      return [];
    }
  },

  // Moderator controls - now stored locally
  async muteParticipant(sessionId: string, participantId: string, muted: boolean): Promise<void> {
    try {
      const muteKey = `session_${sessionId}_muted_participants`;
      const mutedParticipants = await window.spark.kv.get<Record<string, boolean>>(muteKey) || {};
      
      mutedParticipants[participantId] = muted;
      await window.spark.kv.set(muteKey, mutedParticipants);
    } catch (error) {
      console.error('Failed to mute participant:', error);
      throw error;
    }
  },

  async removeParticipant(sessionId: string, participantId: string): Promise<void> {
    try {
      const session = await this.getSession(sessionId);
      if (session) {
        const updatedSession = {
          ...session,
          participants: session.participants.filter(id => id !== participantId)
        };
        await window.spark.kv.set(`local_session_${sessionId}`, updatedSession);
        
        // Remove from user's sessions
        const userSessions = await window.spark.kv.get<string[]>(`user_sessions_${participantId}`) || [];
        const filteredSessions = userSessions.filter(id => id !== sessionId);
        await window.spark.kv.set(`user_sessions_${participantId}`, filteredSessions);
      }
    } catch (error) {
      console.error('Failed to remove participant:', error);
      throw error;
    }
  },

  async updateSessionSettings(sessionId: string, settings: { 
    allowParticipantVideo?: boolean; 
    allowParticipantAudio?: boolean; 
    lockSession?: boolean;
  }): Promise<void> {
    try {
      const settingsKey = `session_${sessionId}_settings`;
      const currentSettings = await window.spark.kv.get<any>(settingsKey) || {};
      
      const updatedSettings = { ...currentSettings, ...settings };
      await window.spark.kv.set(settingsKey, updatedSettings);
    } catch (error) {
      console.error('Failed to update session settings:', error);
      throw error;
    }
  },

  async getSessionSettings(sessionId: string): Promise<{
    allowParticipantVideo?: boolean; 
    allowParticipantAudio?: boolean; 
    lockSession?: boolean;
  }> {
    try {
      const settingsKey = `session_${sessionId}_settings`;
      return await window.spark.kv.get<any>(settingsKey) || {
        allowParticipantVideo: true,
        allowParticipantAudio: true,
        lockSession: false
      };
    } catch (error) {
      console.error('Failed to get session settings:', error);
      return {
        allowParticipantVideo: true,
        allowParticipantAudio: true,
        lockSession: false
      };
    }
  },

  async getMutedParticipants(sessionId: string): Promise<Record<string, boolean>> {
    try {
      const muteKey = `session_${sessionId}_muted_participants`;
      return await window.spark.kv.get<Record<string, boolean>>(muteKey) || {};
    } catch (error) {
      console.error('Failed to get muted participants:', error);
      return {};
    }
  },

  // No longer needed - remove auth token creation
  async createAuthToken(user: { id: string; displayName: string }): Promise<string> {
    // Just return a mock token for compatibility
    return `local_token_${user.id}`;
  }
};