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
  onCreateSession: (session: Omit<Session, 'id' | 'createdAt' | 'participants' | 'status'>) => void
}

export default function CreateSessionDialog({ open, onOpenChange, onCreateSession }: CreateSessionDialogProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [privacy, setPrivacy] = useState<Session['privacy']>('public')
  const [hostName, setHostName] = useState('')
  const [maxParticipants, setMaxParticipants] = useState(50)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!title.trim() || !hostName.trim()) return

    onCreateSession({
      title: title.trim(),
      description: description.trim(),
      privacy,
      hostName: hostName.trim(),
      maxParticipants,
      inviteCode: privacy === 'private' ? generateInviteCode() : undefined
    })

    // Reset form
    setTitle('')
    setDescription('')
    setPrivacy('public')
    setHostName('')
    setMaxParticipants(50)
  }

  const generateInviteCode = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase()
  }

  const privacyOptions = [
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
      value: 'interview' as const,
      label: 'Mock Interview',
      description: '1-on-1 practice session with recording',
      icon: UserCheck,
      badge: '1:1'
    }
  ]

  const selectedPrivacy = privacyOptions.find(option => option.value === privacy)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Video className="w-5 h-5" />
            Create Live Session
          </DialogTitle>
          <DialogDescription>
            Set up your live video session with privacy controls and participant limits.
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
              <Label htmlFor="host">Your Name *</Label>
              <Input
                id="host"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="Enter your display name..."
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
            <Label>Privacy Settings</Label>
            <div className="grid gap-3">
              {privacyOptions.map((option) => {
                const Icon = option.icon
                const isSelected = privacy === option.value
                
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setPrivacy(option.value)}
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

          <div className="space-y-2">
            <Label htmlFor="maxParticipants">Max Participants</Label>
            <Select value={maxParticipants.toString()} onValueChange={(value) => setMaxParticipants(parseInt(value))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 participants</SelectItem>
                <SelectItem value="25">25 participants</SelectItem>
                <SelectItem value="50">50 participants</SelectItem>
                <SelectItem value="100">100 participants</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {selectedPrivacy && (
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <selectedPrivacy.icon className="w-4 h-4 text-primary" />
                <span className="font-medium text-sm">Session Setup</span>
              </div>
              <p className="text-sm text-muted-foreground">
                {privacy === 'public' && "Your session will appear in the public directory and anyone can join with the link."}
                {privacy === 'private' && "You'll receive an invite code to share with specific people. Only invited users can join."}
                {privacy === 'interview' && "This creates a 1-on-1 session perfect for practice interviews with automatic recording."}
              </p>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim() || !hostName.trim()}>
              Create Session
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}