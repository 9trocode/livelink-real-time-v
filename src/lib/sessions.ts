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

export const sessionService = {
  async createSession(sessionData: CreateSessionData, hostId: string): Promise<Session> {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const inviteCode = sessionData.type === 'private' ? 
      Math.random().toString(36).substr(2, 8).toUpperCase() : undefined;
    
    const session: Session = {
      id: sessionId,
      title: sessionData.title,
      type: sessionData.type,
      hostId,
      participants: [hostId],
      maxParticipants: sessionData.maxParticipants,
      status: 'waiting',
      createdAt: Date.now(),
      inviteCode,
      description: sessionData.description,
      mockConfig: sessionData.mockConfig
    };

    // Store session in KV
    await window.spark.kv.set(`session_${sessionId}`, session);
    
    // Add to active sessions list
    const activeSessions = await window.spark.kv.get<string[]>('active_sessions') || [];
    await window.spark.kv.set('active_sessions', [...activeSessions, sessionId]);
    
    // Add to user's sessions
    const userSessions = await window.spark.kv.get<string[]>(`user_sessions_${hostId}`) || [];
    await window.spark.kv.set(`user_sessions_${hostId}`, [...userSessions, sessionId]);

    return session;
  },

  async getSession(sessionId: string): Promise<Session | null> {
    return await window.spark.kv.get<Session>(`session_${sessionId}`) || null;
  },

  async joinSession(sessionId: string, userId: string, inviteCode?: string): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    if (session.type === 'private' && session.inviteCode !== inviteCode) {
      throw new Error('Invalid invite code');
    }

    if (session.participants.length >= session.maxParticipants) {
      throw new Error('Session is full');
    }

    if (session.participants.includes(userId)) {
      return; // Already joined
    }

    const updatedSession: Session = {
      ...session,
      participants: [...session.participants, userId],
      status: 'live'
    };

    await window.spark.kv.set(`session_${sessionId}`, updatedSession);
    
    // Add to user's sessions
    const userSessions = await window.spark.kv.get<string[]>(`user_sessions_${userId}`) || [];
    if (!userSessions.includes(sessionId)) {
      await window.spark.kv.set(`user_sessions_${userId}`, [...userSessions, sessionId]);
    }
  },

  async endSession(sessionId: string): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    const updatedSession: Session = {
      ...session,
      status: 'ended'
    };

    await window.spark.kv.set(`session_${sessionId}`, updatedSession);
    
    // Remove from active sessions
    const activeSessions = await window.spark.kv.get<string[]>('active_sessions') || [];
    const filteredSessions = activeSessions.filter(id => id !== sessionId);
    await window.spark.kv.set('active_sessions', filteredSessions);
  },

  async getUserSessions(userId: string): Promise<Session[]> {
    const userSessionIds = await window.spark.kv.get<string[]>(`user_sessions_${userId}`) || [];
    const sessions: Session[] = [];
    
    for (const sessionId of userSessionIds) {
      const session = await this.getSession(sessionId);
      if (session) {
        sessions.push(session);
      }
    }
    
    return sessions.sort((a, b) => {
      const aTime = typeof a.createdAt === 'number' ? a.createdAt : new Date(a.createdAt).getTime();
      const bTime = typeof b.createdAt === 'number' ? b.createdAt : new Date(b.createdAt).getTime();
      return bTime - aTime;
    });
  },

  async getActiveSessions(): Promise<Session[]> {
    const activeSessionIds = await window.spark.kv.get<string[]>('active_sessions') || [];
    const sessions: Session[] = [];
    
    for (const sessionId of activeSessionIds) {
      const session = await this.getSession(sessionId);
      if (session && session.status === 'live') {
        sessions.push(session);
      }
    }
    
    return sessions;
  }
};