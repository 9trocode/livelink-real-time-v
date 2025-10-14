import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
  Note,
  Eye,
  EyeSlash,
  ShieldCheck,
  Warning
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth'
import { joinRoom, getUserMedia, type Room, type Participant } from '@/lib/realtime'
import { ParticipantCounter } from './ParticipantCounter'
import { NotificationBanner } from './NotificationBanner'
import { ConnectionStatus } from './ConnectionStatus'
import { ModeratorControls } from './ModeratorControls'
import { SessionControlService, sendSessionControl } from './SessionControlService'
import { SessionRecorder } from './SessionRecorder'
import { MockInterviewInterface, type InterviewResults } from './MockInterviewInterface'
import { InterviewResults as InterviewResultsComponent } from './InterviewResults'
import type { Session } from '../App'
import type { MockInterviewConfig, InterviewQuestion } from './MockInterviewSetup'

interface VideoSessionViewProps {
  session: Session
  onEndSession: () => void
  onLeaveSession: () => void
}

function RegularVideoSession({ session, onEndSession, onLeaveSession }: VideoSessionViewProps) {
  const { user } = useAuth()
  const [room, setRoom] = useState<Room | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [notes, setNotes] = useState('')
  const [timeElapsed, setTimeElapsed] = useState(0)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [isConnecting, setIsConnecting] = useState(true)
  const [showModeratorControls, setShowModeratorControls] = useState(false)
  const [isBackendConnected, setIsBackendConnected] = useState(false)
  
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const remoteVideoRefs = useRef<Map<string, HTMLVideoElement>>(new Map())

  const userIsHost = session.hostId === user?.id

  // Initialize WebRTC connection
  useEffect(() => {
    const initializeRoom = async () => {
      if (!user) return

      try {
        setIsConnecting(true)
        
        // Get user media
        const media = await getUserMedia({ video: true, audio: true })
        setLocalStream(media)
        
        // Display local video immediately
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = media
          localVideoRef.current.play().catch(console.error)
        }

        // Join room with WebRTC
        const webRTCRoom = await joinRoom(session.id, media, {
          id: user.id,
          displayName: user.displayName,
          isHost: session.hostId === user.id
        })

        setRoom(webRTCRoom)

        // Set up event handlers
        webRTCRoom.onParticipantJoined = (participant) => {
          console.log('Participant joined:', participant.displayName)
          setParticipants(prev => [...prev, participant])
          toast.success(`${participant.displayName} joined the session`)
        }

        webRTCRoom.onParticipantLeft = (participant) => {
          console.log('Participant left:', participant.displayName)
          setParticipants(prev => prev.filter(p => p.id !== participant.id))
          toast.info(`${participant.displayName} left the session`)
          
          // Clean up remote video ref
          remoteVideoRefs.current.delete(participant.id)
        }

        webRTCRoom.onRemoteStreamChanged = (userId, stream) => {
          console.log('Remote stream changed for user:', userId, stream ? 'stream available' : 'stream removed')
          
          if (stream) {
            // Find video element for this participant
            const videoElement = remoteVideoRefs.current.get(userId)
            if (videoElement) {
              videoElement.srcObject = stream
              videoElement.play().catch(console.error)
            }
          } else {
            // Clear video element
            const videoElement = remoteVideoRefs.current.get(userId)
            if (videoElement) {
              videoElement.srcObject = null
            }
          }
        }

        setIsConnecting(false)
        
        // Show different success messages based on connection type
        const isWebRTCRoom = 'ws' in webRTCRoom;
        if (isWebRTCRoom && (webRTCRoom as any).ws && (webRTCRoom as any).ws.readyState === WebSocket.OPEN) {
          setIsBackendConnected(true)
          toast.success('Connected to live video session - other users can join!')
        } else {
          setIsBackendConnected(false)
          toast.success('Video preview ready - run backend server to enable live streaming')
        }

      } catch (error) {
        console.error('Error initializing room:', error)
        setIsConnecting(false)
        
        // More specific error handling
        if (error instanceof Error) {
          if (error.message.includes('getUserMedia') || error.message.includes('camera') || error.message.includes('microphone')) {
            toast.error('Please allow camera and microphone access to join the video session')
          } else if (error.message.includes('signaling') || error.message.includes('WebSocket')) {
            toast.error('Unable to connect to video service. Please check your internet connection.')
          } else {
            toast.error('Failed to connect to video session: ' + error.message)
          }
        } else {
          toast.error('Failed to connect to video session')
        }
      }
    }

    initializeRoom()

    // Cleanup on unmount
    return () => {
      if (room) {
        room.leave().catch(console.error)
      }
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [session.id, user])

  // Update local video when stream changes
  useEffect(() => {
    if (localStream && localVideoRef.current) {
      localVideoRef.current.srcObject = localStream
      localVideoRef.current.play().catch(console.error)
    }
  }, [localStream])

  // Timer for mock interviews
  useEffect(() => {
    if (session.type === 'mock' && session.mockConfig) {
      const interval = setInterval(() => {
        setTimeElapsed(prev => prev + 1)
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [session.type, session.mockConfig])

  const handleToggleAudio = async () => {
    if (room && localStream) {
      const newMutedState = !isMuted
      setIsMuted(newMutedState)
      await room.toggleAudio(!newMutedState)
      
      localStream.getAudioTracks().forEach(track => {
        track.enabled = !newMutedState
      })
      
      toast.success(newMutedState ? 'Microphone muted' : 'Microphone unmuted')
    }
  }

  const handleToggleVideo = async () => {
    if (room && localStream) {
      const newCameraState = !isCameraOff
      setIsCameraOff(newCameraState)
      await room.toggleVideo(!newCameraState)
      
      localStream.getVideoTracks().forEach(track => {
        track.enabled = !newCameraState
      })
      
      toast.success(newCameraState ? 'Camera disabled' : 'Camera enabled')
    }
  }

  const handleScreenShare = async () => {
    try {
      if (!isScreenSharing) {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        })
        
        // Replace video track with screen share
        if (room && localStream) {
          const videoTrack = screenStream.getVideoTracks()[0]
          await room.addTrack(videoTrack)
          
          // Update local display
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = screenStream
          }
          
          setIsScreenSharing(true)
          toast.success('Screen sharing started')
          
          // Handle screen share end
          videoTrack.onended = () => {
            handleStopScreenShare()
          }
        }
      } else {
        handleStopScreenShare()
      }
    } catch (error) {
      console.error('Error sharing screen:', error)
      toast.error('Failed to share screen')
    }
  }

  const handleStopScreenShare = async () => {
    if (localStream && localVideoRef.current) {
      localVideoRef.current.srcObject = localStream
      setIsScreenSharing(false)
      toast.success('Screen sharing stopped')
    }
  }

  const handleLeave = async () => {
    try {
      if (room) {
        await room.leave()
      }
      onLeaveSession()
    } catch (error) {
      console.error('Error leaving session:', error)
      onLeaveSession()
    }
  }

  const handleEndSession = async () => {
    try {
      // Send end session control to all participants
      if (userIsHost) {
        await sendSessionControl({
          type: 'end_session',
          sessionId: session.id,
          fromUserId: user?.id || '',
          fromDisplayName: user?.displayName || ''
        })
      }
      
      if (room) {
        await room.leave()
      }
      onEndSession()
    } catch (error) {
      console.error('Error ending session:', error)
      onEndSession()
    }
  }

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

  const handleParticipantMuted = (participantId: string, muted: boolean) => {
    setParticipants(prev => 
      prev.map(p => 
        p.id === participantId ? { ...p, isMuted: muted } : p
      )
    )
  }

  const handleParticipantRemoved = (participantId: string) => {
    setParticipants(prev => prev.filter(p => p.id !== participantId))
    // In a real implementation, this would also disconnect the participant from WebRTC
  }

  const handleSessionLocked = (locked: boolean) => {
    // In a real implementation, this would update session state to prevent new joins
    console.log('Session lock status changed:', locked)
  }

  const handleMuteReceived = async (muted: boolean) => {
    if (room && localStream) {
      setIsMuted(muted)
      await room.toggleAudio(!muted)
      
      localStream.getAudioTracks().forEach(track => {
        track.enabled = !muted
      })
    }
  }

  const handleRemoveReceived = () => {
    // Handle being removed from session
    handleLeave()
  }

  const handleSessionEndedReceived = () => {
    // Handle session being ended by host
    onEndSession()
  }

  const allParticipants = room?.localParticipant ? [room.localParticipant, ...participants] : participants
  const participantCount = allParticipants.length
  const isHost = session.hostId === user?.id

  if (isConnecting) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Connecting to video session...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Session Control Service */}
      <SessionControlService
        session={session}
        currentUserId={user?.id || ''}
        onMuteReceived={handleMuteReceived}
        onRemoveReceived={handleRemoveReceived}
        onSessionEnded={handleSessionEndedReceived}
      />
      
      {/* Header */}
      <header className="bg-card border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={handleLeave} className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Leave
            </Button>
            <div>
              <h1 className="font-semibold">{session.title}</h1>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                <span>LIVE</span>
                <span>•</span>
                <ParticipantCounter sessionId={session.id} showDetails={false} />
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
            <ParticipantCounter sessionId={session.id} />
            {userIsHost && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setShowModeratorControls(!showModeratorControls)}
                className="gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {showModeratorControls ? 'Hide' : 'Show'} Controls
              </Button>
            )}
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
      <div className="flex-1 flex flex-col">
        {/* Connection Status */}
        <div className="px-4 pt-4">
          <ConnectionStatus sessionId={session.id} />
        </div>
        
        {/* Backend Warning Banner */}
        {!isBackendConnected && (
          <div className="px-4 pt-4">
            <Alert variant="default" className="border-warning/50 bg-warning/10">
              <Warning className="w-4 h-4 text-warning" />
              <AlertTitle className="text-warning-foreground">Video Preview Mode</AlertTitle>
              <AlertDescription className="text-sm">
                The WebRTC signaling server is not running. You can see your own camera/microphone, but other users cannot join this session.
                <br />
                To enable live streaming: run <code className="bg-muted px-1 py-0.5 rounded text-xs">npm run dev</code> in your terminal.
              </AlertDescription>
            </Alert>
          </div>
        )}
        
        {/* Notification Banner */}
        <NotificationBanner sessionId={session.id} className="px-4 pt-4" />
        
        {/* Moderator Controls */}
        {userIsHost && showModeratorControls && (
          <div className="px-4 pt-4">
            <ModeratorControls
              session={session}
              participants={allParticipants}
              currentUserId={user?.id || ''}
              currentUserDisplayName={user?.displayName || ''}
              onParticipantMuted={handleParticipantMuted}
              onParticipantRemoved={handleParticipantRemoved}
              onSessionLocked={handleSessionLocked}
            />
          </div>
        )}
        
        <div className="flex flex-1">
          {/* Video Area */}
          <div className="flex-1 p-4">
          <div className="grid gap-4 h-full">
            {/* Main Video */}
            <Card className="flex-1 min-h-0">
              <CardContent className="p-4 h-full">
                <div className="h-full bg-gray-900 rounded-lg relative overflow-hidden">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  
                  {isCameraOff && (
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                      <div className="text-center text-white">
                        <Avatar className="w-24 h-24 mx-auto mb-4">
                          <AvatarFallback className="text-2xl">
                            {(user?.displayName || 'You').charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <p className="font-medium">{user?.displayName || 'You'}</p>
                      </div>
                    </div>
                  )}
                  
                  {/* Video Controls Overlay */}
                  <div className="absolute bottom-4 left-4 right-4">
                    <div className="flex items-center justify-center gap-3">
                      <Button
                        size="sm"
                        variant={isMuted ? "destructive" : "secondary"}
                        onClick={handleToggleAudio}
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
                        onClick={handleToggleVideo}
                        className="rounded-full w-12 h-12"
                      >
                        {isCameraOff ? (
                          <EyeSlash className="w-5 h-5" />
                        ) : (
                          <Video className="w-5 h-5" />
                        )}
                      </Button>
                      
                      <Button
                        size="sm"
                        variant={isScreenSharing ? "default" : "secondary"}
                        onClick={handleScreenShare}
                        className="rounded-full w-12 h-12"
                      >
                        <Monitor className="w-5 h-5" />
                      </Button>
                      
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={userIsHost ? handleEndSession : handleLeave}
                        className="rounded-full w-12 h-12"
                        title={userIsHost ? "End session for everyone" : "Leave session"}
                      >
                        <PhoneDisconnect className="w-5 h-5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Remote Participant Videos */}
            {participants.length > 0 && (
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 max-h-32">
                {participants.map((participant) => (
                  <Card key={participant.id} className="aspect-video">
                    <CardContent className="p-2 h-full">
                      <div className="h-full bg-gray-800 rounded flex items-center justify-center relative">
                        <video
                          ref={(el) => {
                            if (el) {
                              remoteVideoRefs.current.set(participant.id, el)
                              // Set stream if available
                              const stream = room?.getRemoteStream?.(participant.id)
                              if (stream) {
                                el.srcObject = stream
                              }
                            }
                          }}
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover rounded"
                        />
                        <div className="absolute bottom-1 left-1 right-1">
                          <p className="text-white text-xs truncate bg-black bg-opacity-50 px-1 rounded">
                            {participant.displayName}
                          </p>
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
              
              {/* Recording Controls for Mock Interview */}
              <div className="p-4 border-t">
                <SessionRecorder
                  sessionId={session.id}
                  sessionTitle={session.title}
                  isHost={userIsHost}
                  stream={localStream || undefined}
                />
              </div>
            </div>
          ) : (
            // Regular Participants Sidebar
            <>
              <div className="p-4 border-b">
                <h3 className="font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Participants ({participantCount})
                </h3>
              </div>
              
              <div className="flex-1 overflow-auto">
                <div className="p-4 space-y-3">
                  {allParticipants.map((participant) => (
                    <div key={participant.id} className="flex items-center gap-3">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback>
                          {participant.displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {participant.displayName}
                          {participant.isHost && (
                            <Badge variant="outline" className="ml-2 text-xs">Host</Badge>
                          )}
                          {participant.id === user?.id && (
                            <span className="ml-2 text-xs text-muted-foreground">(You)</span>
                          )}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          {participant.isMuted && (
                            <Badge variant="secondary" className="text-xs">
                              <MicrophoneSlash className="w-3 h-3 mr-1" />
                              Muted
                            </Badge>
                          )}
                        </div>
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

                {/* Recording Controls */}
                <div className="border-t">
                  <SessionRecorder
                    sessionId={session.id}
                    sessionTitle={session.title}
                    isHost={userIsHost}
                    stream={localStream || undefined}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      </div>
    </div>
  )
}

// Main wrapper component that handles routing between regular sessions and mock interviews
export default function VideoSessionView({ session, onEndSession, onLeaveSession }: VideoSessionViewProps) {
  const [interviewResults, setInterviewResults] = useState<InterviewResults | null>(null)
  const [showInterviewResults, setShowInterviewResults] = useState(false)

  // Check if this is a mock interview with AI-generated questions
  const hasAIQuestions = session.mockConfig && 
    typeof session.mockConfig === 'object' && 
    'questions' in session.mockConfig && 
    Array.isArray(session.mockConfig.questions) &&
    'role' in session.mockConfig &&
    'level' in session.mockConfig

  const isMockInterviewWithAI = session.type === 'mock' && hasAIQuestions
  
  // Type assertion is safe here because we checked all required properties above
  const mockConfigWithQuestions = hasAIQuestions ? 
    session.mockConfig as unknown as (MockInterviewConfig & { questions: InterviewQuestion[] }) : 
    undefined

  // For mock interviews with AI questions, show the interview interface
  if (isMockInterviewWithAI && mockConfigWithQuestions && !showInterviewResults) {
    return (
      <MockInterviewInterface
        config={mockConfigWithQuestions}
        questions={mockConfigWithQuestions.questions}
        onComplete={(results) => {
          setInterviewResults(results)
          setShowInterviewResults(true)
        }}
        onExit={onLeaveSession}
      />
    )
  }

  // Show interview results
  if (showInterviewResults && mockConfigWithQuestions && interviewResults) {
    return (
      <InterviewResultsComponent
        config={mockConfigWithQuestions}
        questions={mockConfigWithQuestions.questions}
        results={interviewResults}
        onStartNew={() => {
          setShowInterviewResults(false)
          setInterviewResults(null)
        }}
        onBackToDashboard={onLeaveSession}
      />
    )
  }

  // For regular sessions or legacy mock interviews, show the regular video session
  return (
    <RegularVideoSession 
      session={session} 
      onEndSession={onEndSession} 
      onLeaveSession={onLeaveSession} 
    />
  )
}