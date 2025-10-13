import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Video, Users, Plus, Clock, Share } from '@phosphor-icons/react'
import { ParticipantCounter } from './ParticipantCounter'
import type { Session } from '../App'

interface DashboardProps {
  sessions: Session[]
  onJoinSession: (session: Session) => void
  onCreateSession: () => void
}

export default function Dashboard({ sessions, onJoinSession, onCreateSession }: DashboardProps) {
  const userSessions = sessions || []

  if (userSessions.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
          <Video className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-2">No sessions yet</h3>
        <p className="text-muted-foreground mb-6 max-w-md mx-auto">
          Start your first session to connect with others. You can create public streams, 
          private events, or mock interviews.
        </p>
        <Button onClick={onCreateSession} className="gap-2">
          <Plus className="w-4 h-4" />
          Create Your First Session
        </Button>
      </div>
    )
  }

  const getStatusColor = (status: Session['status']) => {
    switch (status) {
      case 'live': return 'bg-green-500'
      case 'waiting': return 'bg-yellow-500'
      case 'ended': return 'bg-gray-500'
      default: return 'bg-gray-500'
    }
  }

  const getTypeBadge = (type: Session['type']) => {
    switch (type) {
      case 'public': return <Badge variant="default">Public</Badge>
      case 'private': return <Badge variant="secondary">Private</Badge>
      case 'mock': return <Badge variant="outline">Interview</Badge>
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">My Sessions</h2>
          <p className="text-muted-foreground">Manage your video sessions</p>
        </div>
        <Button onClick={onCreateSession} className="gap-2">
          <Plus className="w-4 h-4" />
          New Session
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {userSessions.map((session) => (
          <Card key={session.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-lg leading-tight">{session.title}</CardTitle>
                  <CardDescription className="mt-1">
                    {session.description || `Created ${new Date(session.createdAt).toLocaleDateString()}`}
                  </CardDescription>
                </div>
                <div className={`w-3 h-3 rounded-full ${getStatusColor(session.status)} ml-2 mt-1`} />
              </div>
              
              <div className="flex items-center gap-2">
                {getTypeBadge(session.type)}
                {session.status === 'live' ? (
                  <ParticipantCounter sessionId={session.id} showDetails={false} />
                ) : (
                  <Badge variant="outline" className="gap-1">
                    <Users className="w-3 h-3" />
                    {Array.isArray(session.participants) ? session.participants.length : 0}/{session.maxParticipants}
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                <Clock className="w-4 h-4" />
                <span className="capitalize">{session.status}</span>
                {session.status === 'live' && (
                  <span className="text-green-600 font-medium">• LIVE</span>
                )}
              </div>

              <div className="flex gap-2">
                {session.status === 'live' || session.status === 'waiting' ? (
                  <Button 
                    onClick={() => onJoinSession(session)} 
                    size="sm" 
                    className="flex-1"
                  >
                    <Video className="w-4 h-4 mr-2" />
                    {session.status === 'live' ? 'Join' : 'Start'}
                  </Button>
                ) : (
                  <Button disabled size="sm" className="flex-1">
                    Session Ended
                  </Button>
                )}
                
                {session.type !== 'private' && (
                  <Button variant="outline" size="sm">
                    <Share className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}