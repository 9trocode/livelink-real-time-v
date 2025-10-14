import { useState, useEffect } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Plus, Video, Users, Wrench } from '@phosphor-icons/react'
import { AuthProvider, useAuth } from '@/lib/auth'
import { toast } from 'sonner'
import Dashboard from './components/Dashboard'
import SessionBrowser from './components/SessionBrowser'
import CreateSessionDialog from './components/CreateSessionDialog'
import SessionView from './components/SessionView'
import VideoSessionView from './components/VideoSessionView'
import LoginDialog from './components/LoginDialog'
import { PreJoinMediaTest } from './components/PreJoinMediaTest'
import { DebugPanel } from './components/DebugPanel'
import { BackendStatusBanner } from './components/BackendStatusBanner'
import { sessionService } from '@/lib/sessions'

export type Session = {
  id: string
  title: string
  type: 'public' | 'private' | 'mock'
  hostId: string
  participants: string[]
  maxParticipants: number
  status: 'live' | 'waiting' | 'ended'
  createdAt: string | Date | number
  inviteCode?: string
  description?: string
  mockConfig?: {
    roles: string[]
    timer: number
  }
}

function AppContent() {
  const { user, isLoading } = useAuth()
  const [sessions, setSessions] = useState<Session[]>([])
  const [publicSessions, setPublicSessions] = useState<Session[]>([])
  const [activeTab, setActiveTab] = useState('dashboard')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)
  const [sessionToJoin, setSessionToJoin] = useState<Session | null>(null)
  const [loginDialogOpen, setLoginDialogOpen] = useState(false)

  // Load user sessions when logged in
  useEffect(() => {
    if (user && !isLoading) {
      sessionService.getUserSessions(user.id).then(userSessions => {
        setSessions(userSessions);
      }).catch(error => {
        console.error('Failed to load user sessions:', error);
      });
    }
  }, [user, isLoading]);

  // Load public sessions for browse tab
  useEffect(() => {
    const loadPublicSessions = async () => {
      try {
        const activeSessions = await sessionService.getActiveSessions();
        setPublicSessions(activeSessions);
      } catch (error) {
        console.error('Failed to load public sessions:', error);
      }
    };

    loadPublicSessions();
    // Refresh every 30 seconds
    const interval = setInterval(loadPublicSessions, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateSession = async (sessionData: {
    type: 'public' | 'private' | 'mock'
    title: string
    description?: string
    maxParticipants: number
    mockConfig?: any
  }) => {
    if (!user) {
      toast.error('Please log in to create a session');
      return;
    }

    try {
      const newSession = await sessionService.createSession(sessionData, user.id);
      
      setSessions(current => [...current, newSession])
      setCreateDialogOpen(false)
      setSelectedSession(newSession)
      
      // Refresh public sessions if this is a public session
      if (newSession.type === 'public') {
        const activeSessions = await sessionService.getActiveSessions();
        setPublicSessions(activeSessions);
      }
      
      toast.success('Session created successfully!')
    } catch (error) {
      console.error('Failed to create session:', error)
      toast.error('Failed to create session. Please try again.')
    }
  }

  const handleJoinSession = async (session: Session) => {
    if (!user) {
      toast.error('Please log in to join a session');
      return;
    }

    // Show media test dialog before joining
    setSessionToJoin(session)
  }

  const handleMediaTestComplete = async (mediaReady: boolean) => {
    if (!sessionToJoin || !user) return

    try {
      await sessionService.joinSession(sessionToJoin.id, user.id, sessionToJoin.inviteCode);
      
      // Update local session state
      setSessions(current => 
        current.map(s => 
          s.id === sessionToJoin.id 
            ? { 
                ...s, 
                participants: [...s.participants, user.id],
                status: 'live' as const
              }
            : s
        )
      )
      
      setSelectedSession({
        ...sessionToJoin,
        participants: [...sessionToJoin.participants, user.id],
        status: 'live'
      })
      
      setSessionToJoin(null)
      toast.success('Joined session successfully!')
    } catch (error) {
      console.error('Failed to join session:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to join session. Please try again.')
      setSessionToJoin(null)
    }
  }

  const handleMediaTestCancel = () => {
    setSessionToJoin(null)
  }

  const handleEndSession = async () => {
    if (selectedSession) {
      try {
        await sessionService.endSession(selectedSession.id);
        
        setSessions(current => 
          current.map(s => 
            s.id === selectedSession.id 
              ? { ...s, status: 'ended' as const }
              : s
          )
        )
        
        setSelectedSession(null)
        setActiveTab('dashboard')
        toast.success('Session ended')
      } catch (error) {
        console.error('Failed to end session:', error)
        toast.error('Failed to end session')
      }
    }
  }

  const handleCreateClick = () => {
    if (!user) {
      setLoginDialogOpen(true)
      return
    }
    setCreateDialogOpen(true)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading LiveLink...</p>
        </div>
      </div>
    )
  }

  if (sessionToJoin && user) {
    return (
      <PreJoinMediaTest
        session={sessionToJoin}
        userDisplayName={user.displayName}
        onJoinConfirm={handleMediaTestComplete}
        onCancel={handleMediaTestCancel}
      />
    )
  }

  if (selectedSession) {
    return (
      <VideoSessionView 
        session={selectedSession} 
        onEndSession={handleEndSession}
        onLeaveSession={() => setSelectedSession(null)}
      />
    )
  }

  return (
    <div className="min-h-screen gradient-bg">
      {/* Modern glassmorphic header */}
      <header className="sticky top-0 z-50 glass border-b border-white/[0.08]">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                  <Video className="w-5 h-5 text-primary-foreground" />
                </div>
                <div className="absolute -inset-1 bg-gradient-to-br from-primary/40 to-accent/30 rounded-xl blur opacity-25 -z-10"></div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-white/85 bg-clip-text text-transparent">
                  LiveLink
                </h1>
                <p className="text-xs text-white/65">Enterprise Video Platform</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {user ? (
                <>
                  <div className="text-right hidden md:block">
                    <p className="text-sm font-medium text-white/90">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-white/65">Online</p>
                  </div>
                  <Button 
                    onClick={handleCreateClick}
                    className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-primary-foreground shadow-lg shadow-primary/20 border-0 gap-2 px-6"
                  >
                    <Plus className="w-4 h-4" />
                    Start Session
                  </Button>
                </>
              ) : (
                <Button 
                  onClick={() => setLoginDialogOpen(true)}
                  className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-primary-foreground shadow-lg shadow-primary/20 border-0 gap-2 px-6"
                >
                  <Plus className="w-4 h-4" />
                  Get Started
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <BackendStatusBanner />
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <div className="flex justify-center">
            <TabsList className="glass-card p-1 gap-1 bg-white/[0.1] backdrop-blur-xl">
              <TabsTrigger 
                value="dashboard" 
                className="gap-2 data-[state=active]:bg-white/[0.15] data-[state=active]:text-white text-white/85"
              >
                <Video className="w-4 h-4" />
                My Sessions
              </TabsTrigger>
              <TabsTrigger 
                value="browse" 
                className="gap-2 data-[state=active]:bg-white/[0.15] data-[state=active]:text-white text-white/85"
              >
                <Users className="w-4 h-4" />
                Browse Public
              </TabsTrigger>
              <TabsTrigger 
                value="debug" 
                className="gap-2 data-[state=active]:bg-white/[0.15] data-[state=active]:text-white text-white/85"
              >
                <Wrench className="w-4 h-4" />
                Debug
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="dashboard" className="mt-8">
            <Dashboard 
              sessions={sessions.filter(s => s.status !== 'ended')} 
              onJoinSession={handleJoinSession}
              onCreateSession={handleCreateClick}
            />
          </TabsContent>

          <TabsContent value="browse" className="mt-8">
            <SessionBrowser 
              sessions={publicSessions.filter(s => s.status !== 'ended')} 
              onJoinSession={handleJoinSession}
            />
          </TabsContent>

          <TabsContent value="debug" className="mt-8">
            <div className="flex justify-center">
              <DebugPanel />
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <CreateSessionDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onCreateSession={handleCreateSession}
      />
      
      <LoginDialog
        open={loginDialogOpen}
        onOpenChange={setLoginDialogOpen}
      />
      
      <Toaster />
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}

export default App