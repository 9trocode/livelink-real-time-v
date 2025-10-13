import { Users, WifiX, WifiSlash } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { useSessionNotifications } from '@/hooks/use-session-notifications'

interface ParticipantCounterProps {
  sessionId: string
  showDetails?: boolean
  className?: string
}

export function ParticipantCounter({ sessionId, showDetails = true, className }: ParticipantCounterProps) {
  const {
    participants,
    participantCount,
    notifications,
    isConnected,
    clearNotifications
  } = useSessionNotifications(sessionId)

  const recentNotifications = notifications.slice(0, 5)

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  }

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'connected': return 'bg-green-500'
      case 'disconnected': return 'bg-red-500'
      case 'reconnecting': return 'bg-yellow-500'
      default: return 'bg-gray-500'
    }
  }

  if (!showDetails) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <Users className="w-4 h-4" />
        <span className="text-sm font-medium">{participantCount}</span>
        {!isConnected && <WifiSlash className="w-4 h-4 text-red-500" />}
      </div>
    )
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={`gap-2 ${className}`}>
          <Users className="w-4 h-4" />
          <span>{participantCount}</span>
          {participantCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              Live
            </Badge>
          )}
          {!isConnected && <WifiSlash className="w-4 h-4 text-red-500" />}
        </Button>
      </PopoverTrigger>
      
      <PopoverContent className="w-80 p-0" align="end">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Session Participants</h4>
            <div className="flex items-center gap-2">
              {isConnected ? (
                <WifiX className="w-4 h-4 text-green-500" />
              ) : (
                <WifiSlash className="w-4 h-4 text-red-500" />
              )}
              <Badge variant={participantCount > 0 ? "default" : "secondary"}>
                {participantCount} {participantCount === 1 ? 'person' : 'people'}
              </Badge>
            </div>
          </div>
        </div>

        {participants.length > 0 && (
          <div className="p-4">
            <ScrollArea className="max-h-48">
              <div className="space-y-3">
                {participants.map((participant) => (
                  <div key={participant.id} className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="text-xs">
                          {getInitials(participant.displayName)}
                        </AvatarFallback>
                      </Avatar>
                      <div 
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 border-2 border-background rounded-full ${getStatusColor(participant.status)}`}
                        title={participant.status || 'connected'}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">
                          {participant.displayName}
                        </p>
                        {participant.isHost && (
                          <Badge variant="outline" className="text-xs">
                            Host
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground capitalize">
                        {participant.status || 'connected'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        {recentNotifications.length > 0 && (
          <>
            <Separator />
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h5 className="text-sm font-medium">Recent Activity</h5>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearNotifications}
                  className="text-xs h-6 px-2"
                >
                  Clear
                </Button>
              </div>
              <ScrollArea className="max-h-32">
                <div className="space-y-2">
                  {recentNotifications.map((notification) => (
                    <div key={notification.id} className="text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <p className="font-medium">{notification.title}</p>
                          <p>{notification.message}</p>
                        </div>
                        <span className="text-xs">
                          {new Date(notification.timestamp).toLocaleTimeString([], { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </>
        )}

        {participants.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No participants yet</p>
            <p className="text-xs">Waiting for people to join...</p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}