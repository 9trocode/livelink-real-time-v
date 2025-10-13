import { useEffect, useState, useRef } from 'react'
import { toast } from 'sonner'

export interface ParticipantUpdate {
  type: 'joined' | 'left' | 'status-changed'
  participant: {
    id: string
    displayName: string
    isHost: boolean
    status?: 'connected' | 'disconnected' | 'reconnecting'
  }
  sessionId: string
  timestamp: number
}

export interface SessionNotification {
  id: string
  type: 'participant-joined' | 'participant-left' | 'session-ended' | 'connection-status'
  title: string
  message: string
  timestamp: number
  sessionId: string
  data?: any
}

export function useSessionNotifications(sessionId: string | null) {
  const [notifications, setNotifications] = useState<SessionNotification[]>([])
  const [participants, setParticipants] = useState(() => new Map<string, ParticipantUpdate['participant']>())
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!sessionId) return

    const connectWebSocket = () => {
      const wsPort = import.meta.env.VITE_WS_PORT || '3001'
      const wsHost = import.meta.env.VITE_WS_HOST || 'localhost'
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${wsProtocol}//${wsHost}:${wsPort}/notifications`

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        console.log('Connected to notification server')
        
        // Subscribe to session notifications
        ws.send(JSON.stringify({
          type: 'subscribe',
          sessionId,
          data: { userId: `user_${Date.now()}` } // In real app, use actual user ID
        }))
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          handleNotificationMessage(data)
        } catch (error) {
          console.error('Error parsing notification message:', error)
        }
      }

      ws.onclose = () => {
        console.log('Notification WebSocket disconnected')
        // Attempt to reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000)
      }

      ws.onerror = (error) => {
        console.error('Notification WebSocket error:', error)
      }
    }

    connectWebSocket()

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [sessionId])

  const handleNotificationMessage = (data: any) => {
    switch (data.type) {
      case 'participant-update':
        handleParticipantUpdate(data.payload as ParticipantUpdate)
        break
      case 'session-notification':
        handleSessionNotification(data.payload as SessionNotification)
        break
      case 'participant-list':
        handleParticipantList(data.payload)
        break
    }
  }

  const handleParticipantUpdate = (update: ParticipantUpdate) => {
    setParticipants(prev => {
      const newParticipants = new Map(prev)
      
      if (update.type === 'joined') {
        newParticipants.set(update.participant.id, update.participant)
        
        // Show toast notification
        toast.success(`${update.participant.displayName} joined the session`, {
          duration: 3000,
          description: update.participant.isHost ? 'Host' : 'Participant'
        })
        
      } else if (update.type === 'left') {
        newParticipants.delete(update.participant.id)
        
        // Show toast notification
        toast.info(`${update.participant.displayName} left the session`, {
          duration: 3000
        })
        
      } else if (update.type === 'status-changed') {
        const existing = newParticipants.get(update.participant.id)
        if (existing) {
          newParticipants.set(update.participant.id, {
            ...existing,
            status: update.participant.status
          })
        }
      }
      
      return newParticipants
    })

    // Add to notifications list
    const notification: SessionNotification = {
      id: `${Date.now()}-${Math.random()}`,
      type: update.type === 'joined' ? 'participant-joined' : 'participant-left',
      title: update.type === 'joined' ? 'Participant Joined' : 'Participant Left',
      message: `${update.participant.displayName} ${update.type === 'joined' ? 'joined' : 'left'} the session`,
      timestamp: update.timestamp,
      sessionId: update.sessionId,
      data: update.participant
    }

    setNotifications(prev => [notification, ...prev].slice(0, 50)) // Keep last 50 notifications
  }

  const handleSessionNotification = (notification: SessionNotification) => {
    setNotifications(prev => [notification, ...prev].slice(0, 50))
    
    // Show toast based on notification type
    switch (notification.type) {
      case 'session-ended':
        toast.warning(notification.title, {
          description: notification.message,
          duration: 5000
        })
        break
      case 'connection-status':
        if (notification.data?.status === 'disconnected') {
          toast.error(notification.title, {
            description: notification.message,
            duration: 4000
          })
        } else if (notification.data?.status === 'reconnected') {
          toast.success(notification.title, {
            description: notification.message,
            duration: 2000
          })
        }
        break
    }
  }

  const handleParticipantList = (participantList: ParticipantUpdate['participant'][]) => {
    const newParticipants = new Map<string, ParticipantUpdate['participant']>()
    participantList.forEach(participant => {
      newParticipants.set(participant.id, participant)
    })
    setParticipants(newParticipants)
  }

  const sendParticipantUpdate = (update: Omit<ParticipantUpdate, 'timestamp' | 'sessionId'>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && sessionId) {
      wsRef.current.send(JSON.stringify({
        type: 'participant-update',
        payload: {
          ...update,
          sessionId,
          timestamp: Date.now()
        }
      }))
    }
  }

  const clearNotifications = () => {
    setNotifications([])
  }

  const markNotificationAsRead = (notificationId: string) => {
    setNotifications(prev => 
      prev.filter(notification => notification.id !== notificationId)
    )
  }

  return {
    notifications,
    participants: Array.from(participants.values()),
    participantCount: participants.size,
    sendParticipantUpdate,
    clearNotifications,
    markNotificationAsRead,
    isConnected: wsRef.current?.readyState === WebSocket.OPEN
  }
}