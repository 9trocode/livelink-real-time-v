import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { User, Session, MockConfig } from '../types.js';
import { 
  createSession as dbCreateSession, 
  getSession, 
  getSessionsByHost, 
  getActiveSessions,
  updateSession,
  removeSession,
  createInvite,
  validateInvite,
  useInvite
} from '../db.js';
import { verifyJWT } from './auth.js';
import { createRealtimeKit } from '../realtime/kit.js';

const router = Router();

// Helper function to generate invite codes
function generateInviteCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

// Helper function to generate session ID
function generateSessionId(): string {
  return `session_${crypto.randomUUID()}`;
}

// POST /sessions - Create a new session
router.post('/', verifyJWT, async (req: Request & { user?: User }, res: Response) => {
  try {
    const { type, title, description, maxParticipants = 50, mockConfig } = req.body;
    const user = req.user!;
    
    // Validate required fields
    if (!type || !['public', 'private', 'mock'].includes(type)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'type must be one of: public, private, mock'
      });
    }
    
    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'title is required'
      });
    }
    
    if (maxParticipants < 2 || maxParticipants > 100) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'maxParticipants must be between 2 and 100'
      });
    }
    
    // Validate mock config if provided
    let parsedMockConfig: MockConfig | undefined;
    if (mockConfig) {
      try {
        parsedMockConfig = typeof mockConfig === 'string' ? JSON.parse(mockConfig) : mockConfig;
        if (!parsedMockConfig || !parsedMockConfig.roles || !Array.isArray(parsedMockConfig.roles) || 
            typeof parsedMockConfig.timer !== 'number') {
          throw new Error('Invalid mock config structure');
        }
      } catch (error) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid mockConfig format'
        });
      }
    }
    
    const sessionId = generateSessionId();
    let inviteCode: string | undefined;
    
    // Generate invite code for private sessions
    if (type === 'private') {
      inviteCode = generateInviteCode();
    }
    
    const sessionData: Omit<Session, 'id' | 'createdAt'> & { id: string; createdAt: number } = {
      id: sessionId,
      hostId: user.id,
      type: type as 'public' | 'private' | 'mock',
      status: 'waiting',
      participants: JSON.stringify([user.id]),
      title: title.trim(),
      description: description?.trim() || undefined,
      maxParticipants,
      inviteCode,
      mockConfig: parsedMockConfig ? JSON.stringify(parsedMockConfig) : undefined,
      createdAt: Date.now()
    };
    
    // Create session in database
    const session = dbCreateSession(sessionData);
    
    // Create RealtimeKit room
    try {
      const realtimeKit = createRealtimeKit();
      await realtimeKit.createRoom({ name: sessionId });
    } catch (error) {
      console.error('Failed to create RealtimeKit room:', error);
      // Continue even if RealtimeKit fails - session is still created
    }
    
    // Create invite entry if needed
    if (inviteCode) {
      createInvite(sessionId, inviteCode);
    }
    
    // Generate join link
    const baseUrl = process.env.FRONTEND_URL || `http://localhost:${process.env.PORT || 3000}`;
    const joinLink = inviteCode 
      ? `${baseUrl}/join/${sessionId}?code=${inviteCode}`
      : `${baseUrl}/join/${sessionId}`;
    
    res.status(201).json({
      session: {
        ...session,
        participants: JSON.parse(session.participants)
      },
      joinLink
    });
    
  } catch (error) {
    console.error('Error creating session:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create session'
    });
  }
});

// GET /sessions/:id - Get session details
router.get('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { code } = req.query;
    
    const session = getSession(id);
    if (!session) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Session not found'
      });
    }
    
    // Check if session is private and requires invite code
    if (session.type === 'private' && session.inviteCode) {
      if (!code || code !== session.inviteCode) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Invalid or missing invite code'
        });
      }
    }
    
    res.json({
      session: {
        ...session,
        participants: JSON.parse(session.participants),
        mockConfig: session.mockConfig ? JSON.parse(session.mockConfig) : undefined
      }
    });
    
  } catch (error) {
    console.error('Error getting session:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to get session'
    });
  }
});

// POST /sessions/:id/invite - Generate invite code for session
router.post('/:id/invite', verifyJWT, (req: Request & { user?: User }, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user!;
    
    const session = getSession(id);
    if (!session) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Session not found'
      });
    }
    
    // Only host can generate invite codes
    if (session.hostId !== user.id) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Only session host can generate invite codes'
      });
    }
    
    const code = generateInviteCode();
    createInvite(id, code);
    
    const baseUrl = process.env.FRONTEND_URL || `http://localhost:${process.env.PORT || 3000}`;
    const joinLink = `${baseUrl}/join/${id}?code=${code}`;
    
    res.json({
      code,
      joinLink
    });
    
  } catch (error) {
    console.error('Error generating invite:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to generate invite'
    });
  }
});

// DELETE /sessions/:id - End/delete session
router.delete('/:id', verifyJWT, (req: Request & { user?: User }, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user!;
    
    const session = getSession(id);
    if (!session) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Session not found'
      });
    }
    
    // Only host can delete session
    if (session.hostId !== user.id) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Only session host can end session'
      });
    }
    
    // Update session status to ended
    updateSession(id, { status: 'ended' });
    
    res.json({
      ok: true,
      message: 'Session ended successfully'
    });
    
  } catch (error) {
    console.error('Error ending session:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to end session'
    });
  }
});

// GET /active-sessions - Get all active public sessions
router.get('/', (req: Request, res: Response) => {
  try {
    const sessions = getActiveSessions();
    
    res.json({
      sessions: sessions.map(session => ({
        ...session,
        participants: JSON.parse(session.participants),
        mockConfig: session.mockConfig ? JSON.parse(session.mockConfig) : undefined
      }))
    });
    
  } catch (error) {
    console.error('Error getting active sessions:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to get active sessions'
    });
  }
});

// POST /sessions/:id/join - Join a session
router.post('/:id/join', verifyJWT, (req: Request & { user?: User }, res: Response) => {
  try {
    const { id } = req.params;
    const { inviteCode } = req.body;
    const user = req.user!;
    
    const session = getSession(id);
    if (!session) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Session not found'
      });
    }
    
    // Check if session is ended
    if (session.status === 'ended') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Session has ended'
      });
    }
    
    // Validate invite code for private sessions
    if (session.type === 'private') {
      if (!inviteCode) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Invite code required for private session'
        });
      }
      
      const invite = validateInvite(inviteCode);
      if (!invite || invite.sessionId !== id) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Invalid invite code'
        });
      }
      
      // Mark invite as used
      useInvite(inviteCode);
    }
    
    // Add user to participants
    const participants = JSON.parse(session.participants);
    if (!participants.includes(user.id)) {
      participants.push(user.id);
      
      // Check max participants limit
      if (participants.length > session.maxParticipants) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Session is at maximum capacity'
        });
      }
      
      updateSession(id, { 
        participants: JSON.stringify(participants),
        status: session.status === 'waiting' ? 'live' : session.status
      });
    }
    
    res.json({
      ok: true,
      message: 'Successfully joined session'
    });
    
  } catch (error) {
    console.error('Error joining session:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to join session'
    });
  }
});

export default router;