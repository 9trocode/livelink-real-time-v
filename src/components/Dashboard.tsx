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
      <div className="text-center py-16">
        <div className="relative">
          <div className="w-20 h-20 glass-card rounded-full flex items-center justify-center mx-auto mb-6">
            <Video className="w-10 h-10 text-accent" />
          </div>
          <div className="absolute -inset-4 bg-gradient-to-r from-primary/20 to-accent/20 rounded-full blur-xl -z-10 animate-pulse"></div>
        </div>
        <h3 className="text-2xl font-bold text-white mb-3">Ready to go live?</h3>
        <p className="text-white/70 mb-8 max-w-md mx-auto leading-relaxed">
          Create your first session to connect with others. Host public streams, 
          private meetings, or practice interviews with AI feedback.
        </p>
        <Button 
          onClick={onCreateSession} 
          className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white shadow-lg shadow-primary/25 border-0 gap-2 px-8 py-6 text-lg"
        >
          <Plus className="w-5 h-5" />
          Create Your First Session
        </Button>
      </div>
    )
  }

  const getStatusColor = (status: Session['status']) => {
    switch (status) {
      case 'live': return 'bg-green-400'
      case 'waiting': return 'bg-yellow-400'
      case 'ended': return 'bg-gray-400'
      default: return 'bg-gray-400'
    }
  }

  const getTypeBadge = (type: Session['type']) => {
    switch (type) {
      case 'public': 
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Public</Badge>
      case 'private': 
        return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Private</Badge>
      case 'mock': 
        return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">Interview</Badge>
    }
  }

  const getTypeIcon = (type: Session['type']) => {
    switch (type) {
      case 'public': return <Users className="w-4 h-4 text-green-400" />
      case 'private': return <Share className="w-4 h-4 text-yellow-400" />
      case 'mock': return <Video className="w-4 h-4 text-blue-400" />
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white">My Sessions</h2>
          <p className="text-white/70 mt-1">Manage and join your video sessions</p>
        </div>
        <Button 
          onClick={onCreateSession} 
          className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white shadow-lg shadow-primary/25 border-0 gap-2"
        >
          <Plus className="w-4 h-4" />
          New Session
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {userSessions.map((session) => (
          <Card key={session.id} className="glass-card hover:bg-white/[0.03] transition-all duration-300 group">
            <CardHeader className="pb-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-lg text-white leading-tight group-hover:text-white/90">
                    {session.title}
                  </CardTitle>
                  <CardDescription className="mt-2 text-white/60">
                    {session.description || `Created ${new Date(session.createdAt).toLocaleDateString()}`}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {getTypeIcon(session.type)}
                  <div className={`w-2 h-2 rounded-full ${getStatusColor(session.status)} animate-pulse`} />
                </div>
              </div>
              
              <div className="flex items-center gap-3 pt-3">
                {getTypeBadge(session.type)}
                {session.status === 'live' ? (
                  <ParticipantCounter sessionId={session.id} showDetails={false} />
                ) : (
                  <Badge className="bg-white/5 text-white/70 border-white/20">
                    <Users className="w-3 h-3 mr-1" />
                    {Array.isArray(session.participants) ? session.participants.length : 0}/{session.maxParticipants}
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              <div className="flex items-center gap-2 text-sm text-white/60 mb-4">
                <Clock className="w-4 h-4" />
                <span className="capitalize">{session.status}</span>
                {session.status === 'live' && (
                  <span className="text-green-400 font-medium">• LIVE</span>
                )}
              </div>

              <div className="flex gap-2">
                {session.status === 'live' || session.status === 'waiting' ? (
                  <Button 
                    onClick={() => onJoinSession(session)} 
                    size="sm" 
                    className="flex-1 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white border-0"
                  >
                    <Video className="w-4 h-4 mr-2" />
                    {session.status === 'live' ? 'Join' : 'Start'}
                  </Button>
                ) : (
                  <Button disabled size="sm" className="flex-1 bg-white/10 text-white/50">
                    Session Ended
                  </Button>
                )}
                
                {session.type !== 'private' && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="bg-white/5 border-white/20 text-white hover:bg-white/10"
                  >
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