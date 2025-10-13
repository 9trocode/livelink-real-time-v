import { useEffect, useState } from 'react'
import { useKV } from '@github/spark/hooks'
import { toast } from 'sonner'
import type { Session } from '@/App'

export interface SessionControl {
  type: 'mute' | 'unmute' | 'remove' | 'end_session' | 'lock_session' | 'unlock_session'
  sessionId: string
  targetUserId?: string
  fromUserId: string
  fromDisplayName: string
  timestamp: number
}

interface SessionControlServiceProps {
  session: Session
  currentUserId: string
  onMuteReceived?: (muted: boolean) => void
  onRemoveReceived?: () => void
  onSessionEnded?: () => void
}

export function SessionControlService({
  session,
  currentUserId,
  onMuteReceived,
  onRemoveReceived,
  onSessionEnded
}: SessionControlServiceProps) {
  const [lastProcessedControl, setLastProcessedControl] = useKV<number>(`session_control_last_${session.id}_${currentUserId}`, 0)
  const [sessionControls] = useKV<SessionControl[]>(`session_controls_${session.id}`, [])

  useEffect(() => {
    if (!sessionControls || sessionControls.length === 0) return

    const lastProcessed = lastProcessedControl || 0

    // Process new controls that haven't been handled yet
    const newControls = sessionControls.filter(control => 
      control.timestamp > lastProcessed &&
      control.targetUserId === currentUserId &&
      control.fromUserId !== currentUserId
    ).sort((a, b) => a.timestamp - b.timestamp)

    if (newControls.length === 0) return

    newControls.forEach(control => {
      switch (control.type) {
        case 'mute':
          onMuteReceived?.(true)
          toast.info(`You have been muted by ${control.fromDisplayName}`)
          break
        case 'unmute':
          onMuteReceived?.(false)
          toast.info(`You have been unmuted by ${control.fromDisplayName}`)
          break
        case 'remove':
          onRemoveReceived?.()
          toast.error(`You have been removed from the session by ${control.fromDisplayName}`)
          break
        case 'end_session':
          if (control.targetUserId === undefined) { // Broadcast to all
            onSessionEnded?.()
            toast.error(`Session ended by ${control.fromDisplayName}`)
          }
          break
        case 'lock_session':
          if (control.targetUserId === undefined) { // Broadcast to all
            toast.info(`Session locked by ${control.fromDisplayName} - no new participants can join`)
          }
          break
        case 'unlock_session':
          if (control.targetUserId === undefined) { // Broadcast to all
            toast.info(`Session unlocked by ${control.fromDisplayName}`)
          }
          break
      }
    })

    // Update the last processed timestamp
    const latestTimestamp = Math.max(...newControls.map(c => c.timestamp))
    setLastProcessedControl(latestTimestamp)
  }, [sessionControls, lastProcessedControl, currentUserId, onMuteReceived, onRemoveReceived, onSessionEnded])

  // This component doesn't render anything - it's just for handling session controls
  return null
}

// Helper function to send session controls
export async function sendSessionControl(control: Omit<SessionControl, 'timestamp'>): Promise<void> {
  try {
    const controlWithTimestamp: SessionControl = {
      ...control,
      timestamp: Date.now()
    }

    // Get current controls
    const currentControls = await window.spark.kv.get<SessionControl[]>(`session_controls_${control.sessionId}`) || []
    
    // Add new control
    const updatedControls = [...currentControls, controlWithTimestamp]
    
    // Keep only the last 100 controls to prevent unbounded growth
    const trimmedControls = updatedControls.slice(-100)
    
    // Store updated controls
    await window.spark.kv.set(`session_controls_${control.sessionId}`, trimmedControls)
    
    console.log('Session control sent:', controlWithTimestamp)
  } catch (error) {
    console.error('Failed to send session control:', error)
    throw error
  }
}

// Helper function to clear session controls (called when session ends)
export async function clearSessionControls(sessionId: string): Promise<void> {
  try {
    await window.spark.kv.delete(`session_controls_${sessionId}`)
  } catch (error) {
    console.error('Failed to clear session controls:', error)
  }
}