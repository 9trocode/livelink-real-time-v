import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Share, 
  Copy, 
  Link, 
  QrCode, 
  EnvelopeSimple, 
  Users, 
  Globe,
  Lock,
  CheckCircle
} from '@phosphor-icons/react'
import { toast } from 'sonner'

interface SessionSharingProps {
  sessionId: string
  sessionTitle: string
  sessionType: 'public' | 'private' | 'mock'
  isHost: boolean
  inviteCode?: string
  currentParticipants: number
}

export function SessionSharing({ 
  sessionId, 
  sessionTitle, 
  sessionType, 
  isHost, 
  inviteCode,
  currentParticipants
}: SessionSharingProps) {
  const [qrCodeVisible, setQrCodeVisible] = useState(false)
  const [emailInput, setEmailInput] = useState('')

  const shareLinks = {
    direct: `${window.location.origin}/join/${sessionId}`,
    invite: inviteCode ? `${window.location.origin}/join/${sessionId}?code=${inviteCode}` : '',
    public: sessionType === 'public' ? `${window.location.origin}/session/${sessionId}` : ''
  }

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} copied to clipboard!`)
    } catch (error) {
      // Fallback for browsers that don't support clipboard API
      const textArea = document.createElement('textarea')
      textArea.value = text
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      toast.success(`${label} copied to clipboard!`)
    }
  }

  const generateQRCode = (text: string) => {
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(text)}`
  }

  const shareViaEmail = () => {
    const subject = encodeURIComponent(`Join my ${sessionType} session: ${sessionTitle}`)
    const body = encodeURIComponent(
      `You're invited to join my video session!\n\n` +
      `Session: ${sessionTitle}\n` +
      `Type: ${sessionType.charAt(0).toUpperCase() + sessionType.slice(1)}\n` +
      `Link: ${shareLinks.invite || shareLinks.direct}\n\n` +
      `Click the link to join instantly. No registration required!`
    )
    
    const mailtoUrl = `mailto:${emailInput}?subject=${subject}&body=${body}`
    window.location.href = mailtoUrl
    toast.success('Email client opened')
  }

  const shareViaNative = async () => {
    if ('share' in navigator && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Join ${sessionTitle}`,
          text: `Join my ${sessionType} video session`,
          url: shareLinks.invite || shareLinks.direct
        })
      } catch (error) {
        console.log('Sharing cancelled')
      }
    } else {
      await copyToClipboard(shareLinks.invite || shareLinks.direct, 'Session link')
    }
  }

  const getSessionStatusInfo = () => {
    if (sessionType === 'public') {
      return {
        icon: <Globe className="w-4 h-4 text-green-400" />,
        label: 'Public Session',
        description: 'Anyone can find and join this session'
      }
    } else if (sessionType === 'private') {
      return {
        icon: <Lock className="w-4 h-4 text-yellow-400" />,
        label: 'Private Session',
        description: 'Only people with the invite link can join'
      }
    } else {
      return {
        icon: <Users className="w-4 h-4 text-blue-400" />,
        label: 'Mock Interview',
        description: 'Practice session with limited participants'
      }
    }
  }

  const statusInfo = getSessionStatusInfo()

  return (
    <div className="space-y-6">
      {/* Session Status */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Share className="w-5 h-5" />
            Session Sharing
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
            <div className="flex items-center gap-3">
              {statusInfo.icon}
              <div>
                <div className="font-medium text-white text-sm">{statusInfo.label}</div>
                <div className="text-xs text-white/60">{statusInfo.description}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-medium text-white">{currentParticipants} joined</div>
              <div className="text-xs text-white/60">Live session</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Share Links */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-white">Share Links</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Direct Link */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-white/90">Direct Join Link</label>
            <div className="flex gap-2">
              <Input
                value={shareLinks.direct}
                readOnly
                className="bg-white/5 border-white/20 text-white font-mono text-xs"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(shareLinks.direct, 'Direct link')}
                className="bg-white/5 border-white/20 text-white hover:bg-white/10"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Invite Link (Private sessions) */}
          {shareLinks.invite && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-white/90">Invite Link (with code)</label>
              <div className="flex gap-2">
                <Input
                  value={shareLinks.invite}
                  readOnly
                  className="bg-white/5 border-white/20 text-white font-mono text-xs"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copyToClipboard(shareLinks.invite, 'Invite link')}
                  className="bg-white/5 border-white/20 text-white hover:bg-white/10"
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {/* QR Code */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-white/90">QR Code</label>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQrCodeVisible(!qrCodeVisible)}
                className="gap-2 bg-white/5 border-white/20 text-white hover:bg-white/10"
              >
                <QrCode className="w-4 h-4" />
                {qrCodeVisible ? 'Hide' : 'Show'} QR
              </Button>
            </div>
            
            {qrCodeVisible && (
              <div className="flex justify-center p-4 bg-white/5 rounded-lg">
                <img
                  src={generateQRCode(shareLinks.invite || shareLinks.direct)}
                  alt="Session QR Code"
                  className="rounded-lg"
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Share Actions */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-white">Quick Share</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Email Invite */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                placeholder="Enter email address"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="bg-white/5 border-white/20 text-white placeholder:text-white/50"
              />
              <Button
                onClick={shareViaEmail}
                disabled={!emailInput}
                className="gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20"
              >
                <EnvelopeSimple className="w-4 h-4" />
                Send Invite
              </Button>
            </div>
          </div>

          {/* Native Share */}
          <Button
            onClick={shareViaNative}
            className="w-full gap-2 bg-gradient-to-r from-primary to-accent text-white"
          >
            <Share className="w-4 h-4" />
            {'share' in navigator ? 'Share Session' : 'Copy Link'}
          </Button>
        </CardContent>
      </Card>

      {/* Share Tips */}
      <Alert>
        <CheckCircle className="h-4 w-4" />
        <AlertDescription className="text-white/80">
          <strong>Pro tip:</strong> For the best experience, ask participants to test their camera and microphone before joining.
          {sessionType === 'mock' && ' Mock interviews work best with 2-3 participants maximum.'}
        </AlertDescription>
      </Alert>
    </div>
  )
}