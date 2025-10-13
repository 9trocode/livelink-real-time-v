import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Code, Copy, Monitor, Users } from '@phosphor-icons/react'
import { toast } from 'sonner'

export function DeveloperHelp() {
  const [copied, setCopied] = useState(false)

  const copyCommand = () => {
    navigator.clipboard.writeText('npm run dev')
    setCopied(true)
    toast.success('Command copied to clipboard!')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card className="max-w-2xl mx-auto mt-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Monitor className="w-5 h-5" />
          Enable Live Video Streaming
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Code className="h-4 w-4" />
          <AlertDescription>
            You're currently in <strong>video preview mode</strong>. To enable live streaming with multiple participants, start the backend server.
          </AlertDescription>
        </Alert>
        
        <div className="space-y-2">
          <p className="text-sm font-medium">Run this command in your terminal:</p>
          <div className="flex items-center gap-2 p-3 bg-muted rounded-md font-mono text-sm">
            <code className="flex-1">npm run dev</code>
            <Button
              size="sm"
              variant="outline"
              onClick={copyCommand}
              className="gap-1 h-7"
            >
              <Copy className="w-3 h-3" />
              {copied ? 'Copied!' : 'Copy'}
            </Button>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4 pt-2">
          <div className="text-center">
            <Badge variant="outline" className="mb-2">Current Status</Badge>
            <p className="text-sm text-muted-foreground">Video preview only</p>
          </div>
          <div className="text-center">
            <Badge variant="default" className="mb-2 bg-green-600">With Backend</Badge>
            <p className="text-sm text-muted-foreground">Real-time streaming</p>
          </div>
        </div>
        
        <div className="pt-2 border-t">
          <h4 className="font-medium mb-2 flex items-center gap-1">
            <Users className="w-4 h-4" />
            What you'll get:
          </h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Multiple users can join your live stream</li>
            <li>• Real-time WebRTC peer-to-peer connections</li>
            <li>• Live participant updates and notifications</li>
            <li>• Host controls for managing participants</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}