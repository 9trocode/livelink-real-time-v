import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { parse } from 'url';

interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'join' | 'leave' | 'peer-joined' | 'peer-left' | 'subscribe' | 'participant-update' | 'session-notification';
  data?: any;
  from?: string;
  to?: string;
  sessionId: string;
  payload?: any;
}

interface ParticipantInfo {
  id: string;
  displayName: string;
  isHost: boolean;
  ws: WebSocket;
  joinedAt: number;
  status: 'connected' | 'disconnected' | 'reconnecting';
}

interface NotificationSubscriber {
  userId: string;
  ws: WebSocket;
  sessionIds: Set<string>;
}

interface ParticipantUpdate {
  type: 'joined' | 'left' | 'status-changed';
  participant: {
    id: string;
    displayName: string;
    isHost: boolean;
    status?: 'connected' | 'disconnected' | 'reconnecting';
  };
  sessionId: string;
  timestamp: number;
}

interface SessionNotification {
  id: string;
  type: 'participant-joined' | 'participant-left' | 'session-ended' | 'connection-status';
  title: string;
  message: string;
  timestamp: number;
  sessionId: string;
  data?: any;
}

export class SignalingServer {
  private wss: WebSocketServer;
  private sessions: Map<string, Map<string, ParticipantInfo>> = new Map();
  private notificationSubscribers: Map<string, NotificationSubscriber> = new Map();

  constructor(options: { port?: number; server?: any } = {}) {
    if (options.server) {
      // Attach to existing HTTP server for single-port deployment
      this.wss = new WebSocketServer({ server: options.server });
      console.log(`WebSocket signaling server attached to HTTP server`);
    } else {
      // Create standalone WebSocket server on specified port
      const port = options.port || 3001;
      this.wss = new WebSocketServer({ port });
      console.log(`WebSocket signaling server running on port ${port}`);
    }
    
    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      console.log('New WebSocket connection');
      
      ws.on('message', (data: Buffer) => {
        try {
          const message: SignalingMessage = JSON.parse(data.toString());
          this.handleMessage(ws, message);
        } catch (error) {
          console.error('Error parsing message:', error);
        }
      });

      ws.on('close', () => {
        console.log('WebSocket connection closed');
        this.handleDisconnect(ws);
      });
      
      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });
    });
  }

  private handleMessage(ws: WebSocket, message: SignalingMessage): void {
    switch (message.type) {
      case 'join':
        this.handleJoin(ws, message);
        break;
      case 'leave':
        this.handleLeave(ws, message);
        break;
      case 'subscribe':
        this.handleSubscribe(ws, message);
        break;
      case 'participant-update':
        this.handleParticipantUpdate(message);
        break;
      case 'offer':
      case 'answer':
      case 'ice-candidate':
        this.relayMessage(message);
        break;
    }
  }

  private handleJoin(ws: WebSocket, message: SignalingMessage): void {
    const { sessionId, data } = message;
    const { userId, displayName, isHost } = data;

    if (!this.sessions.has(sessionId)) {
      this.sessions.set(sessionId, new Map());
    }

    const sessionParticipants = this.sessions.get(sessionId)!;
    
    // Add participant to session
    const participant: ParticipantInfo = {
      id: userId,
      displayName,
      isHost,
      ws,
      joinedAt: Date.now(),
      status: 'connected'
    };
    
    sessionParticipants.set(userId, participant);
    
    console.log(`User ${displayName} (${userId}) joined session ${sessionId}`);

    // Notify existing participants about new peer
    sessionParticipants.forEach((existingParticipant, existingUserId) => {
      if (existingUserId !== userId && existingParticipant.ws.readyState === WebSocket.OPEN) {
        existingParticipant.ws.send(JSON.stringify({
          type: 'peer-joined',
          sessionId,
          data: {
            userId,
            displayName,
            isHost
          }
        }));
      }
    });

    // Send existing participants to new peer
    sessionParticipants.forEach((existingParticipant, existingUserId) => {
      if (existingUserId !== userId && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'peer-joined',
          sessionId,
          data: {
            userId: existingUserId,
            displayName: existingParticipant.displayName,
            isHost: existingParticipant.isHost
          }
        }));
      }
    });

    // Send participant update notification
    this.broadcastParticipantUpdate({
      type: 'joined',
      participant: {
        id: userId,
        displayName,
        isHost,
        status: 'connected'
      },
      sessionId,
      timestamp: Date.now()
    });
  }

  private handleLeave(ws: WebSocket, message: SignalingMessage): void {
    const { sessionId, data } = message;
    const { userId } = data;

    const sessionParticipants = this.sessions.get(sessionId);
    if (!sessionParticipants) return;

    const leavingParticipant = sessionParticipants.get(userId);

    // Remove participant
    sessionParticipants.delete(userId);
    
    console.log(`User ${userId} left session ${sessionId}`);

    // Notify remaining participants
    sessionParticipants.forEach((participant) => {
      if (participant.ws.readyState === WebSocket.OPEN) {
        participant.ws.send(JSON.stringify({
          type: 'peer-left',
          sessionId,
          data: { userId }
        }));
      }
    });

    // Send participant update notification
    if (leavingParticipant) {
      this.broadcastParticipantUpdate({
        type: 'left',
        participant: {
          id: userId,
          displayName: leavingParticipant.displayName,
          isHost: leavingParticipant.isHost,
          status: 'disconnected'
        },
        sessionId,
        timestamp: Date.now()
      });
    }

    // Clean up empty sessions
    if (sessionParticipants.size === 0) {
      this.sessions.delete(sessionId);
      
      // Notify subscribers that session ended
      this.broadcastSessionNotification({
        id: `session-ended-${sessionId}-${Date.now()}`,
        type: 'session-ended',
        title: 'Session Ended',
        message: 'The session has ended as all participants have left',
        timestamp: Date.now(),
        sessionId,
        data: { reason: 'no-participants' }
      });
    }
  }

  private relayMessage(message: SignalingMessage): void {
    const { sessionId, to } = message;
    
    if (!to) return;

    const sessionParticipants = this.sessions.get(sessionId);
    if (!sessionParticipants) return;

    const targetParticipant = sessionParticipants.get(to);
    if (targetParticipant && targetParticipant.ws.readyState === WebSocket.OPEN) {
      targetParticipant.ws.send(JSON.stringify(message));
    }
  }

  private handleDisconnect(ws: WebSocket): void {
    // Remove from notification subscribers
    const subscriberToRemove = Array.from(this.notificationSubscribers.entries())
      .find(([_, subscriber]) => subscriber.ws === ws);
    
    if (subscriberToRemove) {
      this.notificationSubscribers.delete(subscriberToRemove[0]);
    }

    // Find and remove the disconnected user from all sessions
    this.sessions.forEach((sessionParticipants, sessionId) => {
      sessionParticipants.forEach((participant, userId) => {
        if (participant.ws === ws) {
          sessionParticipants.delete(userId);
          
          console.log(`User ${userId} disconnected from session ${sessionId}`);

          // Notify remaining participants
          sessionParticipants.forEach((remainingParticipant) => {
            if (remainingParticipant.ws.readyState === WebSocket.OPEN) {
              remainingParticipant.ws.send(JSON.stringify({
                type: 'peer-left',
                sessionId,
                data: { userId }
              }));
            }
          });

          // Send participant update notification
          this.broadcastParticipantUpdate({
            type: 'left',
            participant: {
              id: userId,
              displayName: participant.displayName,
              isHost: participant.isHost,
              status: 'disconnected'
            },
            sessionId,
            timestamp: Date.now()
          });
        }
      });

      // Clean up empty sessions
      if (sessionParticipants.size === 0) {
        this.sessions.delete(sessionId);
      }
    });
  }

  private handleSubscribe(ws: WebSocket, message: SignalingMessage): void {
    const { sessionId, data } = message;
    const { userId } = data;

    console.log(`User ${userId} subscribing to notifications for session ${sessionId}`);

    // Create or update notification subscriber
    const subscriber: NotificationSubscriber = {
      userId,
      ws,
      sessionIds: new Set([sessionId])
    };

    // If subscriber already exists, add this session to their subscriptions
    const existingSubscriber = this.notificationSubscribers.get(userId);
    if (existingSubscriber) {
      existingSubscriber.sessionIds.add(sessionId);
    } else {
      this.notificationSubscribers.set(userId, subscriber);
    }

    // Send current participant list for this session
    const sessionParticipants = this.sessions.get(sessionId);
    if (sessionParticipants && ws.readyState === WebSocket.OPEN) {
      const participantList = Array.from(sessionParticipants.values()).map(p => ({
        id: p.id,
        displayName: p.displayName,
        isHost: p.isHost,
        status: p.status
      }));

      ws.send(JSON.stringify({
        type: 'participant-list',
        payload: participantList
      }));
    }
  }

  private handleParticipantUpdate(message: SignalingMessage): void {
    const update = message.payload as ParticipantUpdate;
    this.broadcastParticipantUpdate(update);
  }

  private broadcastParticipantUpdate(update: ParticipantUpdate): void {
    const message = {
      type: 'participant-update',
      payload: update
    };

    // Send to all notification subscribers interested in this session
    this.notificationSubscribers.forEach((subscriber) => {
      if (subscriber.sessionIds.has(update.sessionId) && 
          subscriber.ws.readyState === WebSocket.OPEN) {
        subscriber.ws.send(JSON.stringify(message));
      }
    });
  }

  private broadcastSessionNotification(notification: SessionNotification): void {
    const message = {
      type: 'session-notification',
      payload: notification
    };

    // Send to all notification subscribers interested in this session
    this.notificationSubscribers.forEach((subscriber) => {
      if (subscriber.sessionIds.has(notification.sessionId) && 
          subscriber.ws.readyState === WebSocket.OPEN) {
        subscriber.ws.send(JSON.stringify(message));
      }
    });
  }

  // Public method to send notifications from external code
  public sendSessionNotification(sessionId: string, notification: Omit<SessionNotification, 'sessionId'>): void {
    this.broadcastSessionNotification({
      ...notification,
      sessionId
    });
  }

  public getSessionParticipants(sessionId: string): ParticipantInfo[] {
    const sessionParticipants = this.sessions.get(sessionId);
    return sessionParticipants ? Array.from(sessionParticipants.values()) : [];
  }

  getSessionStats(): { sessionCount: number, totalParticipants: number } {
    let totalParticipants = 0;
    this.sessions.forEach((participants) => {
      totalParticipants += participants.size;
    });
    
    return {
      sessionCount: this.sessions.size,
      totalParticipants
    };
  }
}

export default SignalingServer;