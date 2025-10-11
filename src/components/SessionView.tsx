import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { 
  Video, 
  VideoCamera, 
  Microphone, 
  MicrophoneSlash,
  Monitor,
  PhoneDisconnect,
  Users,
  Copy,
  ArrowLeft,
  Clock,
  Note
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth'
import type { Session } from '../App'

interface SessionViewProps {
  session: Session
  onEndSession: () => void
  onLeaveSession: () => void
}

export default function SessionView({ session, onEndSession, onLeaveSession }: SessionViewProps) {
  const { user } = useAuth()
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [notes, setNotes] = useState('')
  const [timeElapsed, setTimeElapsed] = useState(0)

  const participantCount = Array.isArray(session.participants) ? session.participants.length : 0

  // Timer for mock interviews
  useEffect(() => {
    if (session.type === 'mock' && session.mockConfig) {
      const interval = setInterval(() => {
        setTimeElapsed(prev => prev + 1)
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [session.type, session.mockConfig])

  const handleCopyInviteLink = () => {
    const link = `${window.location.origin}/join/${session.id}${session.inviteCode ? `?code=${session.inviteCode}` : ''}`
    navigator.clipboard.writeText(link)
    toast.success('Invite link copied to clipboard')
  }

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const exportNotes = () => {
    const content = `# ${session.title} - Interview Notes\n\nDate: ${new Date().toLocaleDateString()}\nDuration: ${formatTime(timeElapsed)}\n\n${notes}`
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${session.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success('Notes exported successfully')
  }

  // Mock participants based on session type and user
  const mockParticipants = [
    { id: user?.id || '1', name: user?.displayName || 'You', isHost: true },
    ...(session.type === 'mock' ? [
      { id: '2', name: 'Interview Partner', isHost: false }
    ] : [
      { id: '2', name: 'Participant 2', isHost: false },
      { id: '3', name: 'Participant 3', isHost: false }
    ])
  ].slice(0, participantCount)

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="bg-card border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={onLeaveSession} className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Leave
            </Button>
            <div>
              <h1 className="font-semibold">{session.title}</h1>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                <span>LIVE</span>
                <span>•</span>
                <span>{participantCount} participants</span>
                {session.type === 'mock' && session.mockConfig && (
                  <>
                    <span>•</span>
                    <Clock className="w-3 h-3" />
                    <span>{formatTime(timeElapsed)}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {session.type !== 'public' && (
              <Button variant="outline" size="sm" onClick={handleCopyInviteLink} className="gap-2">
                <Copy className="w-4 h-4" />
                Copy Link
              </Button>
            )}
            <Badge variant={session.type === 'public' ? 'default' : 'secondary'}>
              {session.type}
            </Badge>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Video Area */}
        <div className="flex-1 p-4">
          <div className="grid gap-4 h-full">
            {/* Main Video */}
            <Card className="flex-1 min-h-0">
              <CardContent className="p-4 h-full">
                <div className="h-full bg-gray-900 rounded-lg relative flex items-center justify-center">
                  {isCameraOff ? (
                    <div className="text-center">
                      <Avatar className="w-24 h-24 mx-auto mb-4">
                        <AvatarFallback className="text-2xl">
                          {(user?.displayName || 'You').charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <p className="text-white font-medium">{user?.displayName || 'You'}</p>
                    </div>
                  ) : (
                    <div className="text-center text-white">
                      <VideoCamera className="w-16 h-16 mx-auto mb-4 opacity-50" />
                      <p className="opacity-75">Video feed would appear here</p>
                    </div>
                  )}
                  
                  {/* Video Controls Overlay */}
                  <div className="absolute bottom-4 left-4 right-4">
                    <div className="flex items-center justify-center gap-3">
                      <Button
                        size="sm"
                        variant={isMuted ? "destructive" : "secondary"}
                        onClick={() => setIsMuted(!isMuted)}
                        className="rounded-full w-12 h-12"
                      >
                        {isMuted ? (
                          <MicrophoneSlash className="w-5 h-5" />
                        ) : (
                          <Microphone className="w-5 h-5" />
                        )}
                      </Button>
                      
                      <Button
                        size="sm"
                        variant={isCameraOff ? "destructive" : "secondary"}
                        onClick={() => setIsCameraOff(!isCameraOff)}
                        className="rounded-full w-12 h-12"
                      >
                        <Video className="w-5 h-5" />
                      </Button>
                      
                      <Button
                        size="sm"
                        variant={isScreenSharing ? "default" : "secondary"}
                        onClick={() => setIsScreenSharing(!isScreenSharing)}
                        className="rounded-full w-12 h-12"
                      >
                        <Monitor className="w-5 h-5" />
                      </Button>
                      
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={onEndSession}
                        className="rounded-full w-12 h-12"
                      >
                        <PhoneDisconnect className="w-5 h-5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Participant Thumbnails */}
            {mockParticipants.length > 1 && (
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 max-h-32">
                {mockParticipants.slice(1).map((participant) => (
                  <Card key={participant.id} className="aspect-video">
                    <CardContent className="p-2 h-full">
                      <div className="h-full bg-gray-800 rounded flex items-center justify-center relative">
                        <Avatar className="w-8 h-8">
                          <AvatarFallback className="text-xs">
                            {participant.name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="absolute bottom-1 left-1 right-1">
                          <p className="text-white text-xs truncate">{participant.name}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="w-80 border-l bg-card">
          {session.type === 'mock' ? (
            // Mock Interview Sidebar with Notes
            <div className="flex flex-col h-full">
              <div className="p-4 border-b">
                <h3 className="font-semibold flex items-center gap-2">
                  <Note className="w-4 h-4" />
                  Interview Notes
                </h3>
                {session.mockConfig && (
                  <div className="flex gap-2 mt-2">
                    {session.mockConfig.roles.map((role: string) => (
                      <Badge key={role} variant="outline" className="text-xs">
                        {role}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="flex-1 p-4">
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Take notes during the interview..."
                  className="h-full resize-none"
                />
              </div>
              
              <div className="p-4 border-t">
                <Button onClick={exportNotes} variant="outline" className="w-full gap-2" size="sm">
                  <Note className="w-4 h-4" />
                  Export Notes
                </Button>
              </div>
            </div>
          ) : (
            // Regular Participants Sidebar
            <>
              <div className="p-4 border-b">
                <h3 className="font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Participants ({mockParticipants.length})
                </h3>
              </div>
              
              <div className="flex-1 overflow-auto">
                <div className="p-4 space-y-3">
                  {mockParticipants.map((participant) => (
                    <div key={participant.id} className="flex items-center gap-3">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback>
                          {participant.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {participant.name}
                          {participant.isHost && (
                            <Badge variant="outline" className="ml-2 text-xs">Host</Badge>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-green-500 rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>
                
                <Separator className="my-4" />
                
                <div className="p-4">
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Session Type:</span>
                      <span className="capitalize">{session.type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Duration:</span>
                      <span>{formatTime(timeElapsed)}</span>
                    </div>
                    {(session.type as string) === 'mock' && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Recording:</span>
                        <Badge variant="destructive" className="text-xs">REC</Badge>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}