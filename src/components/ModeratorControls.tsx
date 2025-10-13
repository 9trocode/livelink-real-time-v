import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu'
import { 
  MicrophoneSlash, 
  Microphone, 
  UserMinus, 
  DotsThree,
  Lock,
  LockOpen,
  ShieldCheck,
  Warning
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { sessionService } from '@/lib/sessions'
import { sendSessionControl } from './SessionControlService'
import type { Session } from '@/App'

interface Participant {
  id: string
  displayName: string
  isHost: boolean
  isMuted?: boolean
  hasVideo?: boolean
}

interface ModeratorControlsProps {
  session: Session
  participants: Participant[]
  currentUserId: string
  currentUserDisplayName: string
  onParticipantMuted?: (participantId: string, muted: boolean) => void
  onParticipantRemoved?: (participantId: string) => void
  onSessionLocked?: (locked: boolean) => void
}

export function ModeratorControls({
  session,
  participants,
  currentUserId,
  currentUserDisplayName,
  onParticipantMuted,
  onParticipantRemoved,
  onSessionLocked
}: ModeratorControlsProps) {
  const [sessionSettings, setSessionSettings] = useState({
    allowParticipantVideo: true,
    allowParticipantAudio: true,
    lockSession: false
  })
  const [processingActions, setProcessingActions] = useState<Set<string>>(new Set())

  const isHost = session.hostId === currentUserId
  const nonHostParticipants = participants.filter(p => !p.isHost)

  if (!isHost) {
    return null
  }

  const handleMuteParticipant = async (participantId: string, muted: boolean) => {
    const actionKey = `mute_${participantId}`
    if (processingActions.has(actionKey)) return

    try {
      setProcessingActions(prev => new Set(prev).add(actionKey))
      
      // Send session control via KV store
      await sendSessionControl({
        type: muted ? 'mute' : 'unmute',
        sessionId: session.id,
        targetUserId: participantId,
        fromUserId: currentUserId,
        fromDisplayName: currentUserDisplayName
      })

      // Also try the API call for backend sync (but don't fail if it doesn't work)
      try {
        await sessionService.muteParticipant(session.id, participantId, muted)
      } catch (apiError) {
        console.warn('API mute call failed, but KV control was sent:', apiError)
      }
      
      onParticipantMuted?.(participantId, muted)
      
      const participant = participants.find(p => p.id === participantId)
      toast.success(`${participant?.displayName} has been ${muted ? 'muted' : 'unmuted'}`)
    } catch (error) {
      console.error('Failed to mute participant:', error)
      toast.error('Failed to mute participant')
    } finally {
      setProcessingActions(prev => {
        const newSet = new Set(prev)
        newSet.delete(actionKey)
        return newSet
      })
    }
  }

  const handleRemoveParticipant = async (participantId: string) => {
    const actionKey = `remove_${participantId}`
    if (processingActions.has(actionKey)) return

    const participant = participants.find(p => p.id === participantId)
    if (!participant) return

    try {
      setProcessingActions(prev => new Set(prev).add(actionKey))
      
      // Send session control via KV store
      await sendSessionControl({
        type: 'remove',
        sessionId: session.id,
        targetUserId: participantId,
        fromUserId: currentUserId,
        fromDisplayName: currentUserDisplayName
      })

      // Also try the API call for backend sync
      try {
        await sessionService.removeParticipant(session.id, participantId)
      } catch (apiError) {
        console.warn('API remove call failed, but KV control was sent:', apiError)
      }

      onParticipantRemoved?.(participantId)
      toast.success(`${participant.displayName} has been removed from the session`)
    } catch (error) {
      console.error('Failed to remove participant:', error)
      toast.error('Failed to remove participant')
    } finally {
      setProcessingActions(prev => {
        const newSet = new Set(prev)
        newSet.delete(actionKey)
        return newSet
      })
    }
  }

  const handleMuteAll = async () => {
    if (processingActions.has('muteAll')) return

    try {
      setProcessingActions(prev => new Set(prev).add('muteAll'))
      
      // Send mute control to each non-host participant
      const mutePromises = nonHostParticipants.map(p => 
        sendSessionControl({
          type: 'mute',
          sessionId: session.id,
          targetUserId: p.id,
          fromUserId: currentUserId,
          fromDisplayName: currentUserDisplayName
        })
      )
      await Promise.all(mutePromises)
      
      // Also try API calls for backend sync
      try {
        const apiMutePromises = nonHostParticipants.map(p => 
          sessionService.muteParticipant(session.id, p.id, true)
        )
        await Promise.all(apiMutePromises)
      } catch (apiError) {
        console.warn('API mute all failed, but KV controls were sent:', apiError)
      }
      
      // Notify parent component
      nonHostParticipants.forEach(p => onParticipantMuted?.(p.id, true))
      
      toast.success('All participants have been muted')
    } catch (error) {
      console.error('Failed to mute all participants:', error)
      toast.error('Failed to mute all participants')
    } finally {
      setProcessingActions(prev => {
        const newSet = new Set(prev)
        newSet.delete('muteAll')
        return newSet
      })
    }
  }

  const handleUnmuteAll = async () => {
    if (processingActions.has('unmuteAll')) return

    try {
      setProcessingActions(prev => new Set(prev).add('unmuteAll'))
      
      // Send unmute control to each non-host participant
      const unmutePromises = nonHostParticipants.map(p => 
        sendSessionControl({
          type: 'unmute',
          sessionId: session.id,
          targetUserId: p.id,
          fromUserId: currentUserId,
          fromDisplayName: currentUserDisplayName
        })
      )
      await Promise.all(unmutePromises)
      
      // Also try API calls for backend sync
      try {
        const apiUnmutePromises = nonHostParticipants.map(p => 
          sessionService.muteParticipant(session.id, p.id, false)
        )
        await Promise.all(apiUnmutePromises)
      } catch (apiError) {
        console.warn('API unmute all failed, but KV controls were sent:', apiError)
      }
      
      // Notify parent component
      nonHostParticipants.forEach(p => onParticipantMuted?.(p.id, false))
      
      toast.success('All participants have been unmuted')
    } catch (error) {
      console.error('Failed to unmute all participants:', error)
      toast.error('Failed to unmute all participants')
    } finally {
      setProcessingActions(prev => {
        const newSet = new Set(prev)
        newSet.delete('unmuteAll')
        return newSet
      })
    }
  }

  const handleSessionSettingChange = async (setting: keyof typeof sessionSettings, value: boolean) => {
    try {
      const newSettings = { ...sessionSettings, [setting]: value }
      setSessionSettings(newSettings)
      
      // Send session control for lock/unlock
      if (setting === 'lockSession') {
        await sendSessionControl({
          type: value ? 'lock_session' : 'unlock_session',
          sessionId: session.id,
          fromUserId: currentUserId,
          fromDisplayName: currentUserDisplayName
        })
        onSessionLocked?.(value)
      }
      
      // Also try API call for backend sync
      try {
        await sessionService.updateSessionSettings(session.id, { [setting]: value })
      } catch (apiError) {
        console.warn('API settings update failed, but KV control was sent:', apiError)
      }
      
      if (setting === 'lockSession') {
        toast.success(value ? 'Session locked - no new participants can join' : 'Session unlocked')
      } else if (setting === 'allowParticipantAudio') {
        toast.success(value ? 'Participants can now use audio' : 'Participants audio disabled')
      } else if (setting === 'allowParticipantVideo') {
        toast.success(value ? 'Participants can now use video' : 'Participants video disabled')
      }
    } catch (error) {
      console.error('Failed to update session settings:', error)
      toast.error('Failed to update session settings')
      // Revert the change
      setSessionSettings(prev => ({ ...prev, [setting]: !value }))
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <ShieldCheck className="w-4 h-4" />
          Moderator Controls
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Session Settings */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="lock-session" className="flex items-center gap-2 text-sm">
              {sessionSettings.lockSession ? (
                <Lock className="w-3 h-3" />
              ) : (
                <LockOpen className="w-3 h-3" />
              )}
              Lock Session
            </Label>
            <Switch
              id="lock-session"
              checked={sessionSettings.lockSession}
              onCheckedChange={(checked) => handleSessionSettingChange('lockSession', checked)}
            />
          </div>
          
          <div className="flex items-center justify-between">
            <Label htmlFor="allow-audio" className="text-sm">Allow Participant Audio</Label>
            <Switch
              id="allow-audio"
              checked={sessionSettings.allowParticipantAudio}
              onCheckedChange={(checked) => handleSessionSettingChange('allowParticipantAudio', checked)}
            />
          </div>
          
          <div className="flex items-center justify-between">
            <Label htmlFor="allow-video" className="text-sm">Allow Participant Video</Label>
            <Switch
              id="allow-video"
              checked={sessionSettings.allowParticipantVideo}
              onCheckedChange={(checked) => handleSessionSettingChange('allowParticipantVideo', checked)}
            />
          </div>
        </div>

        <Separator />

        {/* Bulk Actions */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Bulk Actions</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleMuteAll}
              disabled={processingActions.has('muteAll') || nonHostParticipants.length === 0}
              className="gap-2 flex-1"
            >
              <MicrophoneSlash className="w-3 h-3" />
              Mute All
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleUnmuteAll}
              disabled={processingActions.has('unmuteAll') || nonHostParticipants.length === 0}
              className="gap-2 flex-1"
            >
              <Microphone className="w-3 h-3" />
              Unmute All
            </Button>
          </div>
        </div>

        <Separator />

        {/* Individual Participant Controls */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Participant Controls</p>
          {nonHostParticipants.length === 0 ? (
            <p className="text-xs text-muted-foreground">No participants to manage</p>
          ) : (
            <div className="space-y-2">
              {nonHostParticipants.map((participant) => (
                <div key={participant.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-md">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-sm font-medium truncate">
                      {participant.displayName}
                    </span>
                    {participant.isMuted && (
                      <Badge variant="secondary" className="text-xs">
                        Muted
                      </Badge>
                    )}
                  </div>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0"
                        disabled={processingActions.has(`mute_${participant.id}`) || processingActions.has(`remove_${participant.id}`)}
                      >
                        <DotsThree className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => handleMuteParticipant(participant.id, !participant.isMuted)}
                        className="gap-2"
                      >
                        {participant.isMuted ? (
                          <>
                            <Microphone className="w-3 h-3" />
                            Unmute
                          </>
                        ) : (
                          <>
                            <MicrophoneSlash className="w-3 h-3" />
                            Mute
                          </>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => handleRemoveParticipant(participant.id)}
                        className="gap-2 text-destructive focus:text-destructive"
                      >
                        <UserMinus className="w-3 h-3" />
                        Remove from Session
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Warning for end session */}
        <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3">
          <div className="flex items-start gap-2">
            <Warning className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
            <div className="text-xs text-destructive">
              <p className="font-medium">Host Controls</p>
              <p>As the host, you can end the entire session for everyone using the end call button in the video area.</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}