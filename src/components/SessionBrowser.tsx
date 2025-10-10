import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Video, Users, Clock } from '@phosphor-icons/react'
import { useAuth } from '@/lib/auth'
import type { Session } from '../App'

interface SessionBrowserProps {
  sessions: Session[]
  onJoinSession: (session: Session) => void
}

export default function SessionBrowser({ sessions, onJoinSession }: SessionBrowserProps) {
  const { user } = useAuth()
  const publicSessions = sessions || []

  if (publicSessions.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
          <Users className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-2">No public sessions</h3>
        <p className="text-muted-foreground max-w-md mx-auto">
          There are currently no live public sessions available. Check back later or 
          create your own public session to get started.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Public Sessions</h2>
        <p className="text-muted-foreground">Join live sessions from the community</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {publicSessions.map((session) => {
          // Get host name from participants or use a placeholder
          const hostName = user?.displayName || 'Unknown Host'
          
          return (
            <Card key={session.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start gap-3">
                  <Avatar className="w-10 h-10">
                    <AvatarFallback>
                      {hostName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg leading-tight truncate">
                      {session.title}
                    </CardTitle>
                    <CardDescription>by {hostName}</CardDescription>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-xs font-medium text-red-600">LIVE</span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-0">
                {session.description && (
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                    {session.description}
                  </p>
                )}
                
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Users className="w-4 h-4" />
                      <span>{Array.isArray(session.participants) ? session.participants.length : 0}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>Started {getRelativeTime(new Date(session.createdAt))}</span>
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={() => onJoinSession(session)} 
                  className="w-full gap-2"
                  size="sm"
                >
                  <Video className="w-4 h-4" />
                  Join Live Session
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function getRelativeTime(date: Date): string {
  const now = new Date()
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))
  
  if (diffInMinutes < 1) return 'now'
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`
  
  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) return `${diffInHours}h ago`
  
  return date.toLocaleDateString()
}