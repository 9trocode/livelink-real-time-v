import { useState, useEffect } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { PlugsConnected, Warning, CheckCircle, X } from '@phosphor-icons/react'

export function BackendStatusBanner() {
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking')
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch('http://localhost:3000/health', {
          method: 'GET',
          signal: AbortSignal.timeout(3000)
        })
        if (response.ok) {
          setBackendStatus('connected')
        } else {
          setBackendStatus('disconnected')
        }
      } catch (error) {
        setBackendStatus('disconnected')
      }
    }

    checkBackend()
    const interval = setInterval(checkBackend, 10000)
    return () => clearInterval(interval)
  }, [])

  if (dismissed || backendStatus === 'checking') {
    return null
  }

  if (backendStatus === 'connected') {
    return (
      <Alert className="glass-card border-success/30 bg-success/5 mb-6 relative">
        <CheckCircle className="h-5 w-5 text-success" weight="fill" />
        <AlertTitle className="text-success-foreground">Backend Connected</AlertTitle>
        <AlertDescription className="text-white/75">
          Live streaming is enabled. Users can now join sessions and stream video.
        </AlertDescription>
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 h-6 w-6 text-white/60 hover:text-white/90"
          onClick={() => setDismissed(true)}
        >
          <X className="h-4 w-4" />
        </Button>
      </Alert>
    )
  }

  return (
    <Alert className="glass-card border-warning/30 bg-warning/5 mb-6 relative">
      <Warning className="h-5 w-5 text-warning" weight="fill" />
      <AlertTitle className="text-warning-foreground">Backend Not Running - Preview Mode</AlertTitle>
      <AlertDescription className="text-white/75 space-y-3">
        <p>
          The WebRTC signaling server is not running. You can preview your camera/microphone, 
          but live streaming with other users is unavailable.
        </p>
        <div className="bg-black/20 rounded-lg p-3 font-mono text-sm mt-2 border border-white/10">
          <div className="text-white/60 mb-1">To enable live streaming, run:</div>
          <code className="text-primary">npm run dev</code>
        </div>
        <p className="text-xs text-white/60 mt-2">
          This will start both the frontend and backend servers. The backend provides WebRTC signaling for peer connections.
        </p>
      </AlertDescription>
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 h-6 w-6 text-white/60 hover:text-white/90"
        onClick={() => setDismissed(true)}
      >
        <X className="h-4 w-4" />
      </Button>
    </Alert>
  )
}
