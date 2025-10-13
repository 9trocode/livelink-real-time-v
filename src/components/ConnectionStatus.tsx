import { useState, useEffect } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { WifiSlash, WifiHigh, Users } from '@phosphor-icons/react'

interface ConnectionStatusProps {
  sessionId: string
  className?: string
}

export function ConnectionStatus({ sessionId, className }: ConnectionStatusProps) {
  const [isConnected, setIsConnected] = useState(false)
  const [connectionType, setConnectionType] = useState<'signaling' | 'local'>('local')

  useEffect(() => {
    // Try to connect to signaling server to check status
    const checkConnection = () => {
      try {
        let wsUrl: string;
        
        // Same logic as realtime.ts
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
          wsUrl = 'ws://localhost:3001';
        } else {
          const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
          const host = window.location.hostname
          const port = ':3001'
          wsUrl = `${protocol}//${host}${port}`
        }
        
        const testWs = new WebSocket(wsUrl)
        
        testWs.onopen = () => {
          setIsConnected(true)
          setConnectionType('signaling')
          testWs.close()
        }
        
        testWs.onerror = () => {
          setIsConnected(false)
          setConnectionType('local')
        }
        
        // Timeout after 3 seconds
        setTimeout(() => {
          if (testWs.readyState === WebSocket.CONNECTING) {
            testWs.close()
            setIsConnected(false)
            setConnectionType('local')
          }
        }, 3000)
      } catch (error) {
        setIsConnected(false)
        setConnectionType('local')
      }
    }

    checkConnection()
    // Check connection every 30 seconds
    const interval = setInterval(checkConnection, 30000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className={className}>
      {connectionType === 'local' ? (
        <Alert>
          <WifiSlash className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>Video preview mode - live streaming unavailable</span>
            <Badge variant="outline" className="gap-1">
              <WifiSlash className="w-3 h-3" />
              Local Only
            </Badge>
          </AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <WifiHigh className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>Live streaming enabled - others can join your session</span>
            <Badge variant="default" className="gap-1 bg-green-600">
              <Users className="w-3 h-3" />
              Live
            </Badge>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}