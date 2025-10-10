import { useState } from 'react'
import { useKV } from '@github/spark/hooks'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Plus, Video, Users } from '@phosphor-icons/react'
import Dashboard from './components/Dashboard'
import SessionBrowser from './components/SessionBrowser'
import CreateSessionDialog from './components/CreateSessionDialog'
import SessionView from './components/SessionView'

export type Session = {
  id: string
  title: string
  privacy: 'public' | 'private' | 'interview'
  hostName: string
  participants: number
  maxParticipants: number
  status: 'live' | 'waiting' | 'ended'
  createdAt: string | Date
  inviteCode?: string
  description?: string
}

function App() {
  const [sessions, setSessions] = useKV<Session[]>('livelink-sessions', [])
  const [activeTab, setActiveTab] = useState('dashboard')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)

  const handleCreateSession = (sessionData: Omit<Session, 'id' | 'createdAt' | 'participants' | 'status'>) => {
    const newSession: Session = {
      ...sessionData,
      id: `session_${Date.now()}`,
      createdAt: new Date(),
      participants: 1,
      status: 'waiting'
    }
    
    setSessions((current) => [...(current || []), newSession])
    setCreateDialogOpen(false)
    setSelectedSession(newSession)
  }

  const handleJoinSession = (session: Session) => {
    setSessions((current) => 
      (current || []).map(s => 
        s.id === session.id 
          ? { ...s, participants: s.participants + 1, status: 'live' }
          : s
      )
    )
    setSelectedSession(session)
  }

  const handleEndSession = () => {
    if (selectedSession) {
      setSessions((current) => 
        (current || []).map(s => 
          s.id === selectedSession.id 
            ? { ...s, status: 'ended' }
            : s
        )
      )
      setSelectedSession(null)
      setActiveTab('dashboard')
    }
  }

  if (selectedSession) {
    return (
      <SessionView 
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
              <h1 className="text-2xl font-bold text-foreground">LiveLink</h1>
            </div>
            <Button 
              onClick={() => setCreateDialogOpen(true)}
              className="gap-2"
            >
              <Plus className="w-4 h-4" />
              Start Live
            </Button>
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
              sessions={sessions || []} 
              onJoinSession={handleJoinSession}
              onCreateSession={() => setCreateDialogOpen(true)}
            />
          </TabsContent>

          <TabsContent value="browse">
            <SessionBrowser 
              sessions={(sessions || []).filter(s => s.privacy === 'public' && s.status === 'live')} 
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
      
      <Toaster />
    </div>
  )
}

export default App