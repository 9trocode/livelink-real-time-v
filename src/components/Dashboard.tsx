import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Video, Users, Plus, Clock, Share, Info } from '@phosphor-icons/react'
import { ParticipantCounter } from './ParticipantCounter'
import { DeveloperHelp } from './DeveloperHelp'
import { VideoTest } from './VideoTest'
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
      <div className="space-y-8">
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
        
        <div className="grid gap-8 md:grid-cols-2">
          <VideoTest />
          <DeveloperHelp />
        </div>
      </div>
    )
  }

  const getStatusColor = (status: Session['status']) => {
    switch (status) {
      case 'live': return 'bg-green-500 shadow-green-500/50'
      case 'waiting': return 'bg-yellow-500 shadow-yellow-500/50'
      case 'ended': return 'bg-gray-500 shadow-gray-500/50'
      default: return 'bg-gray-500 shadow-gray-500/50'
    }
  }

  const getTypeBadge = (type: Session['type']) => {
    switch (type) {
      case 'public': 
        return <Badge className="bg-green-500/25 text-green-300 border-green-500/40 font-medium px-3 py-1">Public Stream</Badge>
      case 'private': 
        return <Badge className="bg-yellow-500/25 text-yellow-300 border-yellow-500/40 font-medium px-3 py-1">Private Meeting</Badge>
      case 'mock': 
        return <Badge className="bg-blue-500/25 text-blue-300 border-blue-500/40 font-medium px-3 py-1">Mock Interview</Badge>
    }
  }

  const getTypeIcon = (type: Session['type']) => {
    switch (type) {
      case 'public': return <Users className="w-5 h-5 text-green-300" />
      case 'private': return <Share className="w-5 h-5 text-yellow-300" />
      case 'mock': return <Video className="w-5 h-5 text-blue-300" />
    }
  }

  return (
    <div className="space-y-8">
      {/* Info Banner */}
      <Alert className="glass-card border-info/30 bg-info/10">
        <Info className="w-4 h-4 text-info" />
        <AlertTitle className="text-info-foreground">Preview Mode Active</AlertTitle>
        <AlertDescription className="text-white/70 text-sm">
          You can create sessions and test your camera/microphone. To enable live streaming with other users, 
          run the backend server with <code className="bg-muted px-1 py-0.5 rounded text-xs">npm run dev</code> in your terminal.
        </AlertDescription>
      </Alert>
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
          <Card key={session.id} className="glass-card hover:bg-white/[0.12] transition-all duration-300 group border-white/[0.2] shadow-xl shadow-black/40 bg-white/[0.08]">
            <CardHeader className="pb-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-lg text-white leading-tight group-hover:text-white/90 font-semibold">
                    {session.title}
                  </CardTitle>
                  <CardDescription className="mt-2 text-white/65 leading-relaxed">
                    {session.description || `Created ${new Date(session.createdAt).toLocaleDateString()}`}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-white/[0.12] border border-white/[0.25]">
                    {getTypeIcon(session.type)}
                  </div>
                  <div className={`w-3 h-3 rounded-full ${getStatusColor(session.status)} ${session.status === 'live' ? 'animate-pulse' : ''} shadow-lg`} />
                </div>
              </div>
              
              <div className="flex items-center gap-3 pt-4">
                {getTypeBadge(session.type)}
                {session.status === 'live' ? (
                  <ParticipantCounter sessionId={session.id} showDetails={false} />
                ) : (
                  <Badge className="bg-white/[0.15] text-white/90 border-white/[0.3] px-3 py-1">
                    <Users className="w-3 h-3 mr-1.5" />
                    {Array.isArray(session.participants) ? session.participants.length : 0}/{session.maxParticipants}
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              <div className="flex items-center gap-2 text-sm text-white/80 mb-6 p-3 rounded-lg bg-white/[0.08] border border-white/[0.2]">
                <Clock className="w-4 h-4 text-accent" />
                <span className="capitalize font-medium">{session.status}</span>
                {session.status === 'live' && (
                  <>
                    <span className="text-white/50">•</span>
                    <span className="text-green-400 font-semibold flex items-center gap-1">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      LIVE NOW
                    </span>
                  </>
                )}
              </div>

              <div className="flex gap-3">
                {session.status === 'live' || session.status === 'waiting' ? (
                  <Button 
                    onClick={() => onJoinSession(session)} 
                    size="sm" 
                    className="flex-1 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white border-0 shadow-lg shadow-primary/25 gap-2 py-6"
                  >
                    <Video className="w-4 h-4" />
                    {session.status === 'live' ? 'Join Session' : 'Start Session'}
                  </Button>
                ) : (
                  <Button disabled size="sm" className="flex-1 bg-white/[0.12] text-white/60 border border-white/[0.2] py-6">
                    Session Ended
                  </Button>
                )}
                
                {session.type !== 'private' && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="bg-white/[0.15] border-white/[0.3] text-white/95 hover:bg-white/[0.2] hover:text-white py-6 px-4"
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