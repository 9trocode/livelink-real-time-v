import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { 
  Video, 
  VideoCamera, 
  Microphone, 
  MicrophoneSlash,
  Monitor,
  PhoneDisconnect,
  Users,
  Copy,
  ArrowLeft
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { Session } from '../App'

interface SessionViewProps {
  session: Session
  onEndSession: () => void
  onLeaveSession: () => void
}

export default function SessionView({ session, onEndSession, onLeaveSession }: SessionViewProps) {
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)

  const handleCopyInviteLink = () => {
    const link = `${window.location.origin}/join/${session.id}${session.inviteCode ? `?code=${session.inviteCode}` : ''}`
    navigator.clipboard.writeText(link)
    toast.success('Invite link copied to clipboard')
  }

  const mockParticipants = [
    { id: '1', name: session.hostName, isHost: true },
    { id: '2', name: 'Sarah Chen', isHost: false },
    { id: '3', name: 'Mike Johnson', isHost: false },
  ].slice(0, session.participants)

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
                <span>{session.participants} participants</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {session.privacy !== 'public' && (
              <Button variant="outline" size="sm" onClick={handleCopyInviteLink} className="gap-2">
                <Copy className="w-4 h-4" />
                Copy Link
              </Button>
            )}
            <Badge variant={session.privacy === 'public' ? 'default' : 'secondary'}>
              {session.privacy}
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
                          {session.hostName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <p className="text-white font-medium">{session.hostName}</p>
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
                  <span className="capitalize">{session.privacy}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duration:</span>
                  <span>12:34</span>
                </div>
                {session.privacy === 'interview' && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Recording:</span>
                    <Badge variant="destructive" className="text-xs">REC</Badge>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}