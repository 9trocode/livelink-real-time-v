import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { VideoCamera, Microphone, MicrophoneSlash, EyeSlash, Play, Stop } from '@phosphor-icons/react'
import { getUserMedia } from '@/lib/realtime'
import { toast } from 'sonner'

export function VideoTest() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [isActive, setIsActive] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  const startTest = async () => {
    try {
      const mediaStream = await getUserMedia({ video: true, audio: true })
      setStream(mediaStream)
      setIsActive(true)
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream
        videoRef.current.play()
      }
      
      toast.success('Video test started successfully!')
    } catch (error) {
      console.error('Error starting video test:', error)
      toast.error('Failed to access camera/microphone. Please allow permissions.')
    }
  }

  const stopTest = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
      setStream(null)
    }
    setIsActive(false)
    setIsMuted(false)
    setIsVideoOff(false)
    
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    
    toast.info('Video test stopped')
  }

  const toggleAudio = () => {
    if (stream) {
      stream.getAudioTracks().forEach(track => {
        track.enabled = isMuted
      })
      setIsMuted(!isMuted)
    }
  }

  const toggleVideo = () => {
    if (stream) {
      stream.getVideoTracks().forEach(track => {
        track.enabled = isVideoOff
      })
      setIsVideoOff(!isVideoOff)
    }
  }

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop())
      }
    }
  }, [stream])

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <VideoCamera className="w-5 h-5" />
          Camera & Microphone Test
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="aspect-video bg-gray-900 rounded-lg overflow-hidden relative">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          {!isActive && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
              <p className="text-white/70">Click "Start Test" to begin</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div className="space-x-2">
            {isActive && (
              <>
                <Button
                  size="sm"
                  variant={isMuted ? "destructive" : "outline"}
                  onClick={toggleAudio}
                >
                  {isMuted ? <MicrophoneSlash className="w-4 h-4" /> : <Microphone className="w-4 h-4" />}
                </Button>
                <Button
                  size="sm"
                  variant={isVideoOff ? "destructive" : "outline"}
                  onClick={toggleVideo}
                >
                  {isVideoOff ? <EyeSlash className="w-4 h-4" /> : <VideoCamera className="w-4 h-4" />}
                </Button>
              </>
            )}
          </div>
          
          <div className="space-x-2">
            {!isActive ? (
              <Button onClick={startTest} className="gap-2">
                <Play className="w-4 h-4" />
                Start Test
              </Button>
            ) : (
              <Button onClick={stopTest} variant="destructive" className="gap-2">
                <Stop className="w-4 h-4" />
                Stop Test
              </Button>
            )}
          </div>
        </div>

        {isActive && (
          <div className="flex justify-between text-sm">
            <div className="flex items-center gap-2">
              <Badge variant={stream?.getAudioTracks().length ? "default" : "destructive"}>
                Microphone: {stream?.getAudioTracks().length ? 'Ready' : 'Not Available'}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={stream?.getVideoTracks().length ? "default" : "destructive"}>
                Camera: {stream?.getVideoTracks().length ? 'Ready' : 'Not Available'}
              </Badge>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}