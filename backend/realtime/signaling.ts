import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { parse } from 'url';

interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'join' | 'leave' | 'peer-joined' | 'peer-left';
  data?: any;
  from?: string;
  to?: string;
  sessionId: string;
}

interface ParticipantInfo {
  id: string;
  displayName: string;
  isHost: boolean;
  ws: WebSocket;
}

export class SignalingServer {
  private wss: WebSocketServer;
  private sessions: Map<string, Map<string, ParticipantInfo>> = new Map();

  constructor(port: number = 3001) {
    this.wss = new WebSocketServer({ port });
    console.log(`WebSocket signaling server running on port ${port}`);
    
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
      ws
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
  }

  private handleLeave(ws: WebSocket, message: SignalingMessage): void {
    const { sessionId, data } = message;
    const { userId } = data;

    const sessionParticipants = this.sessions.get(sessionId);
    if (!sessionParticipants) return;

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

    // Clean up empty sessions
    if (sessionParticipants.size === 0) {
      this.sessions.delete(sessionId);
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
        }
      });

      // Clean up empty sessions
      if (sessionParticipants.size === 0) {
        this.sessions.delete(sessionId);
      }
    });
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