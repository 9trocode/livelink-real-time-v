import { useState, useEffect } from 'react'
import { X, Users, UserPlus, UserMinus, Warning } from '@phosphor-icons/react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useSessionNotifications, type SessionNotification } from '@/hooks/use-session-notifications'

interface NotificationBannerProps {
  sessionId: string
  className?: string
}

export function NotificationBanner({ sessionId, className }: NotificationBannerProps) {
  const { notifications, markNotificationAsRead } = useSessionNotifications(sessionId)
  const [visibleNotifications, setVisibleNotifications] = useState<SessionNotification[]>([])

  useEffect(() => {
    // Show only the most recent 3 notifications that aren't connection status
    const importantNotifications = notifications
      .filter(n => n.type !== 'connection-status')
      .slice(0, 3)
    
    setVisibleNotifications(importantNotifications)
  }, [notifications])

  const getIcon = (type: SessionNotification['type']) => {
    switch (type) {
      case 'participant-joined':
        return <UserPlus className="w-4 h-4" />
      case 'participant-left':
        return <UserMinus className="w-4 h-4" />
      case 'session-ended':
        return <Warning className="w-4 h-4" />
      default:
        return <Users className="w-4 h-4" />
    }
  }

  const getVariant = (type: SessionNotification['type']): 'default' | 'destructive' => {
    switch (type) {
      case 'session-ended':
        return 'destructive'
      default:
        return 'default'
    }
  }

  const handleDismiss = (notificationId: string) => {
    markNotificationAsRead(notificationId)
    setVisibleNotifications(prev => prev.filter(n => n.id !== notificationId))
  }

  if (visibleNotifications.length === 0) {
    return null
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {visibleNotifications.map((notification) => (
        <Alert 
          key={notification.id}
          variant={getVariant(notification.type)}
          className="relative animate-in slide-in-from-top-2 duration-300"
        >
          <div className="flex items-start gap-3 pr-8">
            {getIcon(notification.type)}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="text-sm font-semibold">{notification.title}</h4>
                <Badge variant="outline" className="text-xs">
                  {new Date(notification.timestamp).toLocaleTimeString([], { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })}
                </Badge>
              </div>
              <AlertDescription className="text-sm">
                {notification.message}
              </AlertDescription>
              
              {notification.data && notification.type === 'participant-joined' && (
                <div className="mt-2 flex items-center gap-2">
                  {notification.data.isHost && (
                    <Badge variant="secondary" className="text-xs">
                      Host
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleDismiss(notification.id)}
            className="absolute top-2 right-2 h-6 w-6 p-0"
          >
            <X className="w-3 h-3" />
          </Button>
        </Alert>
      ))}
    </div>
  )
}