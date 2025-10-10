import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Globe, Lock, UserCheck, Video, Users, Clock } from '@phosphor-icons/react'
import type { Session } from '../App'

interface CreateSessionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreateSession: (session: {
    type: 'public' | 'private' | 'mock'
    title: string
    description?: string
    maxParticipants: number
    mockConfig?: any
  }) => void
}

export default function CreateSessionDialog({ open, onOpenChange, onCreateSession }: CreateSessionDialogProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<Session['type']>('public')
  const [maxParticipants, setMaxParticipants] = useState(50)
  const [mockTimer, setMockTimer] = useState(30)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!title.trim()) return

    const mockConfig = type === 'mock' ? {
      roles: ['interviewer', 'interviewee'],
      timer: mockTimer * 60 // convert minutes to seconds
    } : undefined

    onCreateSession({
      title: title.trim(),
      description: description.trim() || undefined,
      type,
      maxParticipants,
      mockConfig
    })

    // Reset form
    setTitle('')
    setDescription('')
    setType('public')
    setMaxParticipants(50)
    setMockTimer(30)
  }

  const typeOptions = [
    {
      value: 'public' as const,
      label: 'Public Session',
      description: 'Anyone can discover and join',
      icon: Globe,
      badge: 'Open'
    },
    {
      value: 'private' as const,
      label: 'Private Session', 
      description: 'Invite-only with access codes',
      icon: Lock,
      badge: 'Invite Only'
    },
    {
      value: 'mock' as const,
      label: 'Mock Interview',
      description: '1-on-1 practice session with timer',
      icon: UserCheck,
      badge: '1:1'
    }
  ]

  const selectedType = typeOptions.find(option => option.value === type)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Video className="w-5 h-5" />
            Create Session
          </DialogTitle>
          <DialogDescription>
            Set up your video session with privacy controls and participant limits.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="title">Session Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter your session title..."
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what your session is about..."
                rows={3}
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label>Session Type</Label>
            <div className="grid gap-3">
              {typeOptions.map((option) => {
                const Icon = option.icon
                const isSelected = type === option.value
                
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setType(option.value)}
                    className={`p-4 rounded-lg border text-left transition-colors ${
                      isSelected 
                        ? 'border-primary bg-primary/5' 
                        : 'border-border hover:bg-muted/50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Icon className={`w-5 h-5 mt-0.5 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium">{option.label}</span>
                          <Badge variant={isSelected ? 'default' : 'secondary'} className="text-xs">
                            {option.badge}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{option.description}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {type === 'mock' && (
            <div className="space-y-2">
              <Label htmlFor="mockTimer">Interview Duration (minutes)</Label>
              <Select value={mockTimer.toString()} onValueChange={(value) => setMockTimer(parseInt(value))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="maxParticipants">Max Participants</Label>
            <Select value={maxParticipants.toString()} onValueChange={(value) => setMaxParticipants(parseInt(value))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2">2 participants</SelectItem>
                <SelectItem value="10">10 participants</SelectItem>
                <SelectItem value="25">25 participants</SelectItem>
                <SelectItem value="50">50 participants</SelectItem>
                <SelectItem value="100">100 participants</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {selectedType && (
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <selectedType.icon className="w-4 h-4 text-primary" />
                <span className="font-medium text-sm">Session Setup</span>
              </div>
              <p className="text-sm text-muted-foreground">
                {type === 'public' && "Your session will appear in the public directory and anyone can join with the link."}
                {type === 'private' && "You'll receive an invite code to share with specific people. Only invited users can join."}
                {type === 'mock' && "This creates a timed interview session with role assignments and note-taking features."}
              </p>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim()}>
              Create Session
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}