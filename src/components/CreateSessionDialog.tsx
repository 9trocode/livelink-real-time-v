import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Globe, Lock, UserCheck, Video, Users, Clock, Sparkle, Camera, ArrowLeft } from '@phosphor-icons/react'
import { MockInterviewSetup, type MockInterviewConfig, type InterviewQuestion } from './MockInterviewSetup'
import { MediaTestDialog, type MediaTestResults } from './MediaTestDialog'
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

type DialogStep = 'type-selection' | 'basic-config' | 'mock-setup' | 'media-test'

export default function CreateSessionDialog({ open, onOpenChange, onCreateSession }: CreateSessionDialogProps) {
  const [step, setStep] = useState<DialogStep>('type-selection')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<Session['type']>('public')
  const [maxParticipants, setMaxParticipants] = useState(50)
  const [mockConfig, setMockConfig] = useState<MockInterviewConfig | null>(null)
  const [mockQuestions, setMockQuestions] = useState<InterviewQuestion[]>([])
  const [mediaTestResults, setMediaTestResults] = useState<MediaTestResults | null>(null)
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false)

  const handleDialogClose = (open: boolean) => {
    if (!open) {
      // Reset all state when closing
      setStep('type-selection')
      setTitle('')
      setDescription('')
      setType('public')
      setMaxParticipants(50)
      setMockConfig(null)
      setMockQuestions([])
      setMediaTestResults(null)
      setIsGeneratingQuestions(false)
    }
    onOpenChange(open)
  }

  const handleTypeSelection = (selectedType: Session['type']) => {
    setType(selectedType)
    if (selectedType === 'mock') {
      setStep('mock-setup')
    } else {
      setStep('basic-config')
    }
  }

  const handleBasicConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    if (type === 'mock' && mockConfig && mockQuestions.length > 0) {
      // For mock interviews, proceed to media test
      setStep('media-test')
    } else {
      // For regular sessions, create immediately
      createSession()
    }
  }

  const handleMockConfigComplete = (config: MockInterviewConfig, questions: InterviewQuestion[]) => {
    setMockConfig(config)
    setMockQuestions(questions)
    setTitle(title || `${config.role} Mock Interview`)
    setDescription(description || `${config.level} level ${config.role} interview practice session`)
    setIsGeneratingQuestions(false)
    setStep('basic-config')
  }

  const handleMediaTestComplete = (results: MediaTestResults) => {
    setMediaTestResults(results)
    createSession()
  }

  const createSession = () => {
    const sessionMockConfig = mockConfig && mockQuestions.length > 0 ? {
      ...mockConfig,
      questions: mockQuestions,
      mediaTestResults
    } : undefined

    onCreateSession({
      title: title.trim(),
      description: description.trim() || undefined,
      type,
      maxParticipants,
      mockConfig: sessionMockConfig
    })

    handleDialogClose(false)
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
      label: 'AI Mock Interview',
      description: 'AI-generated questions with feedback',
      icon: UserCheck,
      badge: 'AI Powered'
    }
  ]

  return (
    <>
      <Dialog open={open && step !== 'media-test'} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-4">
              {step !== 'type-selection' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (step === 'mock-setup') setStep('type-selection')
                    else if (step === 'basic-config') {
                      setStep(type === 'mock' ? 'mock-setup' : 'type-selection')
                    }
                  }}
                  className="gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </Button>
              )}
              <div>
                <DialogTitle className="flex items-center gap-2 text-xl">
                  <Video className="w-5 h-5" />
                  {step === 'type-selection' && 'Choose Session Type'}
                  {step === 'mock-setup' && 'Configure Mock Interview'}
                  {step === 'basic-config' && 'Session Details'}
                </DialogTitle>
                <DialogDescription>
                  {step === 'type-selection' && 'Select the type of video session you want to create'}
                  {step === 'mock-setup' && 'Set up your AI-powered mock interview with personalized questions'}
                  {step === 'basic-config' && 'Add details and settings for your session'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Type Selection Step */}
          {step === 'type-selection' && (
            <div className="space-y-4">
              <div className="grid gap-3">
                {typeOptions.map((option) => {
                  const Icon = option.icon
                  
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleTypeSelection(option.value)}
                      className="p-4 rounded-lg border text-left transition-colors hover:bg-muted/50 hover:border-primary/50"
                    >
                      <div className="flex items-start gap-4">
                        <Icon className="w-6 h-6 mt-0.5 text-primary" />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold">{option.label}</h3>
                            <Badge variant="outline">{option.badge}</Badge>
                            {option.value === 'mock' && (
                              <Badge variant="default" className="gap-1">
                                <Sparkle className="w-3 h-3" />
                                New
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{option.description}</p>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Mock Interview Setup Step */}
          {step === 'mock-setup' && (
            <MockInterviewSetup
              onConfigComplete={handleMockConfigComplete}
              onCancel={() => setStep('type-selection')}
              isGenerating={isGeneratingQuestions}
            />
          )}

          {/* Basic Configuration Step */}
          {step === 'basic-config' && (
            <form onSubmit={handleBasicConfigSubmit} className="space-y-6">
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

                {type !== 'mock' && (
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="participants">Maximum Participants</Label>
                      <Select value={maxParticipants.toString()} onValueChange={(value) => setMaxParticipants(parseInt(value))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="2">2 participants</SelectItem>
                          <SelectItem value="5">5 participants</SelectItem>
                          <SelectItem value="10">10 participants</SelectItem>
                          <SelectItem value="25">25 participants</SelectItem>
                          <SelectItem value="50">50 participants</SelectItem>
                          <SelectItem value="100">100 participants</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {/* Mock Interview Summary */}
                {type === 'mock' && mockConfig && (
                  <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                    <h4 className="font-semibold flex items-center gap-2">
                      <Sparkle className="w-4 h-4" />
                      Interview Configuration
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Role:</span>
                        <p className="font-medium">{mockConfig.role}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Level:</span>
                        <p className="font-medium capitalize">{mockConfig.level}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Duration:</span>
                        <p className="font-medium">{mockConfig.duration} minutes</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Questions:</span>
                        <p className="font-medium">{mockQuestions.length} generated</p>
                      </div>
                    </div>
                    {mockConfig.focusAreas.length > 0 && (
                      <div>
                        <span className="text-sm text-muted-foreground">Focus Areas:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {mockConfig.focusAreas.map((area) => (
                            <Badge key={area} variant="outline" className="text-xs">
                              {area}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => handleDialogClose(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="gap-2">
                  {type === 'mock' ? (
                    <>
                      <Camera className="w-4 h-4" />
                      Test Camera & Create
                    </>
                  ) : (
                    <>
                      <Video className="w-4 h-4" />
                      Create Session
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Media Test Dialog for Mock Interviews */}
      <MediaTestDialog
        open={step === 'media-test'}
        onOpenChange={(open) => {
          if (!open) setStep('basic-config')
        }}
        onTestComplete={handleMediaTestComplete}
      />
    </>
  )
}