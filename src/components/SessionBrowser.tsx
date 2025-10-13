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
      <div className="text-center py-16">
        <div className="relative">
          <div className="w-20 h-20 glass-card rounded-full flex items-center justify-center mx-auto mb-6">
            <Users className="w-10 h-10 text-accent" />
          </div>
          <div className="absolute -inset-4 bg-gradient-to-r from-primary/20 to-accent/20 rounded-full blur-xl -z-10 animate-pulse"></div>
        </div>
        <h3 className="text-2xl font-bold text-white mb-3">No live sessions yet</h3>
        <p className="text-white/70 mb-8 max-w-md mx-auto leading-relaxed">
          No public sessions are currently live. Check back later or 
          create your own public session to get the conversation started.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-white">Public Sessions</h2>
        <p className="text-white/70 mt-1">Join live sessions from the community</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {publicSessions.map((session) => {
          // Get host name from participants or use a placeholder
          const hostName = user?.displayName || 'Community Host'
          
          return (
            <Card key={session.id} className="glass-card hover:bg-white/[0.12] transition-all duration-300 group border-white/[0.2] bg-white/[0.08]">
              <CardHeader className="pb-4">
                <div className="flex items-start gap-3">
                  <Avatar className="w-12 h-12 glass border border-white/[0.08]">
                    <AvatarFallback className="bg-gradient-to-br from-primary/20 to-accent/20 text-white font-semibold">
                      {hostName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg text-white leading-tight truncate group-hover:text-white/90">
                      {session.title}
                    </CardTitle>
                    <CardDescription className="text-white/60">
                      by {hostName}
                    </CardDescription>
                  </div>
                  
                  <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-red-500/20 border border-red-500/30">
                    <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse" />
                    <span className="text-xs font-medium text-red-400">LIVE</span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-0">
                {session.description && (
                  <p className="text-sm text-white/70 mb-4 line-clamp-2 leading-relaxed">
                    {session.description}
                  </p>
                )}
                
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-4 text-sm text-white/60">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-accent" />
                      <span>{Array.isArray(session.participants) ? session.participants.length : 0} watching</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      <span>{getRelativeTime(new Date(session.createdAt))}</span>
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={() => onJoinSession(session)} 
                  className="w-full bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white border-0 shadow-lg shadow-primary/20 gap-2"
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