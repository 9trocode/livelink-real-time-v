import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Plus, Video, Users } from '@phosphor-icons/react'
import { AuthProvider, useAuth } from '@/lib/auth'
import { toast } from 'sonner'
import Dashboard from './components/Dashboard'
import SessionBrowser from './components/SessionBrowser'
import CreateSessionDialog from './components/CreateSessionDialog'
import SessionView from './components/SessionView'
import VideoSessionView from './components/VideoSessionView'
import LoginDialog from './components/LoginDialog'
import { sessionsAPI } from '@/lib/api'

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
  const [activeTab, setActiveTab] = useState('dashboard')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)
  const [loginDialogOpen, setLoginDialogOpen] = useState(false)

  const handleCreateSession = async (sessionData: {
    type: 'public' | 'private' | 'mock'
    title: string
    description?: string
    maxParticipants: number
    mockConfig?: any
  }) => {
    try {
      const response = await sessionsAPI.createSession(sessionData)
      
      const newSession: Session = {
        ...response.session,
        participants: response.session.participants || [user!.id]
      }
      
      setSessions(current => [...current, newSession])
      setCreateDialogOpen(false)
      setSelectedSession(newSession)
      
      toast.success('Session created successfully!')
    } catch (error) {
      console.error('Failed to create session:', error)
      toast.error('Failed to create session. Please try again.')
    }
  }

  const handleJoinSession = async (session: Session) => {
    try {
      await sessionsAPI.joinSession(session.id, session.inviteCode)
      
      // Update local session state
      setSessions(current => 
        current.map(s => 
          s.id === session.id 
            ? { 
                ...s, 
                participants: [...s.participants, user!.id],
                status: 'live' as const
              }
            : s
        )
      )
      
      setSelectedSession({
        ...session,
        participants: [...session.participants, user!.id],
        status: 'live'
      })
      
      toast.success('Joined session successfully!')
    } catch (error) {
      console.error('Failed to join session:', error)
      toast.error('Failed to join session. Please try again.')
    }
  }

  const handleEndSession = async () => {
    if (selectedSession) {
      try {
        await sessionsAPI.endSession(selectedSession.id)
        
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
          <p className="text-muted-foreground">Loading EchoLive...</p>
        </div>
      </div>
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
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Video className="w-5 h-5 text-primary-foreground" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">EchoLive</h1>
            </div>
            
            <div className="flex items-center gap-3">
              {user ? (
                <>
                  <span className="text-sm text-muted-foreground">
                    Welcome, {user.displayName}
                  </span>
                  <Button 
                    onClick={handleCreateClick}
                    className="gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Start Session
                  </Button>
                </>
              ) : (
                <Button 
                  onClick={() => setLoginDialogOpen(true)}
                  className="gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Get Started
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid grid-cols-2 w-full max-w-md">
            <TabsTrigger value="dashboard" className="gap-2">
              <Video className="w-4 h-4" />
              My Sessions
            </TabsTrigger>
            <TabsTrigger value="browse" className="gap-2">
              <Users className="w-4 h-4" />
              Browse Public
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard">
            <Dashboard 
              sessions={sessions} 
              onJoinSession={handleJoinSession}
              onCreateSession={handleCreateClick}
            />
          </TabsContent>

          <TabsContent value="browse">
            <SessionBrowser 
              sessions={sessions.filter(s => s.type === 'public' && s.status === 'live')} 
              onJoinSession={handleJoinSession}
            />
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