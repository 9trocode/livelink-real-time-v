import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { 
  Camera, 
  Microphone, 
  MicrophoneSlash, 
  VideoCamera, 
  CheckCircle, 
  XCircle,
  Warning,
  Play,
  Video,
  Eye,
  EyeSlash
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { Session } from '../App'

interface PreJoinMediaTestProps {
  session: Session
  userDisplayName: string
  onJoinConfirm: (mediaReady: boolean) => void
  onCancel: () => void
}

interface SimpleDeviceInfo {
  deviceId: string
  label: string
  kind: string
}

interface MediaDeviceInfo {
  camera: {
    available: boolean
    deviceCount: number
    activeDevice?: string
    error?: string
  }
  microphone: {
    available: boolean
    deviceCount: number
    level: number
    activeDevice?: string
    error?: string
  }
}

export function PreJoinMediaTest({ session, userDisplayName, onJoinConfirm, onCancel }: PreJoinMediaTestProps) {
  const [isOpen, setIsOpen] = useState(true)
  const [currentStream, setCurrentStream] = useState<MediaStream | null>(null)
  const [deviceInfo, setDeviceInfo] = useState<MediaDeviceInfo>({
    camera: { available: false, deviceCount: 0 },
    microphone: { available: false, deviceCount: 0, level: 0 }
  })
  const [isCameraOn, setIsCameraOn] = useState(true)
  const [isMicOn, setIsMicOn] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const [audioLevel, setAudioLevel] = useState(0)
  const [availableDevices, setAvailableDevices] = useState<{
    videoDevices: SimpleDeviceInfo[]
    audioDevices: SimpleDeviceInfo[]
  }>({ videoDevices: [], audioDevices: [] })
  const [selectedVideoDevice, setSelectedVideoDevice] = useState<string>('')
  const [selectedAudioDevice, setSelectedAudioDevice] = useState<string>('')
  
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const micLevelIntervalRef = useRef<number | null>(null)

  useEffect(() => {
    initializeMedia()
    return cleanup
  }, [])

  useEffect(() => {
    if (currentStream && videoRef.current && isCameraOn) {
      videoRef.current.srcObject = currentStream
      videoRef.current.play().catch(console.error)
    }
  }, [currentStream, isCameraOn])

  const cleanup = () => {
    if (currentStream) {
      currentStream.getTracks().forEach(track => track.stop())
      setCurrentStream(null)
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    if (micLevelIntervalRef.current) {
      clearInterval(micLevelIntervalRef.current)
      micLevelIntervalRef.current = null
    }
  }

  const initializeMedia = async () => {
    try {
      setIsLoading(true)
      
      // First, request permissions to get device labels
      const permissionStream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      })
      permissionStream.getTracks().forEach(track => track.stop())
      
      // Get available devices
      const devices = await navigator.mediaDevices.enumerateDevices()
      const videoDevices = devices.filter(device => device.kind === 'videoinput')
      const audioDevices = devices.filter(device => device.kind === 'audioinput')
      
      setAvailableDevices({
        videoDevices: videoDevices.map(device => ({
          deviceId: device.deviceId,
          label: device.label || `Camera ${device.deviceId.slice(0, 8)}...`,
          kind: device.kind
        })),
        audioDevices: audioDevices.map(device => ({
          deviceId: device.deviceId,
          label: device.label || `Microphone ${device.deviceId.slice(0, 8)}...`,
          kind: device.kind
        }))
      })

      // Set default devices
      if (videoDevices.length > 0) {
        setSelectedVideoDevice(videoDevices[0].deviceId)
      }
      if (audioDevices.length > 0) {
        setSelectedAudioDevice(audioDevices[0].deviceId)
      }

      // Get media stream
      await getMediaStream()
      
    } catch (error) {
      console.error('Error initializing media:', error)
      handleMediaError(error)
    }
    setIsLoading(false)
  }

  const getMediaStream = async () => {
    try {
      const constraints: MediaStreamConstraints = {
        video: isCameraOn ? {
          deviceId: selectedVideoDevice ? { exact: selectedVideoDevice } : undefined,
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 }
        } : false,
        audio: isMicOn ? {
          deviceId: selectedAudioDevice ? { exact: selectedAudioDevice } : undefined,
          echoCancellation: true,
          noiseSuppression: true
        } : false
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      
      // Stop previous stream
      if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop())
      }
      
      setCurrentStream(stream)
      
      // Test camera
      const videoTrack = stream.getVideoTracks()[0]
      const audioTrack = stream.getAudioTracks()[0]
      
      setDeviceInfo(prev => ({
        camera: {
          available: !!videoTrack,
          deviceCount: availableDevices.videoDevices.length,
          activeDevice: videoTrack ? videoTrack.label : undefined,
          error: !videoTrack && isCameraOn ? 'No camera access' : undefined
        },
        microphone: {
          available: !!audioTrack,
          deviceCount: availableDevices.audioDevices.length,
          level: 0,
          activeDevice: audioTrack ? audioTrack.label : undefined,
          error: !audioTrack && isMicOn ? 'No microphone access' : undefined
        }
      }))
      
      // Set up audio level monitoring
      if (audioTrack && isMicOn) {
        setupAudioLevelMonitoring(stream)
      }
      
    } catch (error) {
      console.error('Error getting media stream:', error)
      handleMediaError(error)
    }
  }

  const handleMediaError = (error: any) => {
    let cameraError = ''
    let microphoneError = ''
    
    if (error.name === 'NotAllowedError') {
      cameraError = microphoneError = 'Permission denied. Please allow camera and microphone access.'
    } else if (error.name === 'NotFoundError') {
      cameraError = 'No camera found'
      microphoneError = 'No microphone found'
    } else if (error.name === 'NotReadableError') {
      cameraError = microphoneError = 'Device is already in use by another application'
    } else {
      cameraError = microphoneError = error.message || 'Unknown error'
    }
    
    setDeviceInfo(prev => ({
      camera: {
        ...prev.camera,
        error: cameraError
      },
      microphone: {
        ...prev.microphone,
        error: microphoneError
      }
    }))
  }

  const setupAudioLevelMonitoring = (stream: MediaStream) => {
    try {
      if (audioContextRef.current) {
        audioContextRef.current.close()
      }
      
      audioContextRef.current = new AudioContext()
      const source = audioContextRef.current.createMediaStreamSource(stream)
      analyserRef.current = audioContextRef.current.createAnalyser()
      analyserRef.current.fftSize = 256
      source.connect(analyserRef.current)

      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount)
      
      if (micLevelIntervalRef.current) {
        clearInterval(micLevelIntervalRef.current)
      }
      
      micLevelIntervalRef.current = window.setInterval(() => {
        if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArray)
          const average = dataArray.reduce((a, b) => a + b) / dataArray.length
          const level = Math.round((average / 255) * 100)
          setAudioLevel(level)
          
          setDeviceInfo(prev => ({
            ...prev,
            microphone: {
              ...prev.microphone,
              level: level
            }
          }))
        }
      }, 100)
    } catch (error) {
      console.error('Error setting up audio monitoring:', error)
    }
  }

  const handleToggleCamera = async () => {
    setIsCameraOn(!isCameraOn)
    await getMediaStream()
  }

  const handleToggleMicrophone = async () => {
    setIsMicOn(!isMicOn)
    if (isMicOn) {
      // Turn off mic - stop audio level monitoring
      if (micLevelIntervalRef.current) {
        clearInterval(micLevelIntervalRef.current)
        micLevelIntervalRef.current = null
      }
      setAudioLevel(0)
    }
    await getMediaStream()
  }

  const handleDeviceChange = async (deviceId: string, type: 'video' | 'audio') => {
    if (type === 'video') {
      setSelectedVideoDevice(deviceId)
    } else {
      setSelectedAudioDevice(deviceId)
    }
    await getMediaStream()
  }

  const handleJoinSession = () => {
    const mediaReady = deviceInfo.camera.available || deviceInfo.microphone.available
    onJoinConfirm(mediaReady)
    setIsOpen(false)
  }

  const handleSkipTest = () => {
    onJoinConfirm(false)
    setIsOpen(false)
  }

  const canJoin = deviceInfo.camera.available || deviceInfo.microphone.available
  const hasWarnings = (!deviceInfo.camera.available && isCameraOn) || (!deviceInfo.microphone.available && isMicOn)

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <VideoCamera className="w-5 h-5" />
            Test Camera & Microphone
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Make sure your camera and microphone are working before joining "{session.title}"
          </p>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Setting up your camera and microphone...</p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Video Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4" />
                    Video Preview
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleToggleCamera}
                      className="gap-2"
                    >
                      {isCameraOn ? (
                        <>
                          <Eye className="w-4 h-4" />
                          On
                        </>
                      ) : (
                        <>
                          <EyeSlash className="w-4 h-4" />
                          Off
                        </>
                      )}
                    </Button>
                    {availableDevices.videoDevices.length > 1 && (
                      <select
                        value={selectedVideoDevice}
                        onChange={(e) => handleDeviceChange(e.target.value, 'video')}
                        className="text-sm border rounded px-2 py-1"
                      >
                        {availableDevices.videoDevices.map((device: any) => (
                          <option key={device.deviceId} value={device.deviceId}>
                            {device.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="aspect-video bg-gray-900 rounded-lg overflow-hidden relative">
                  {isCameraOn && currentStream ? (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="text-center text-white">
                        <Avatar className="w-24 h-24 mx-auto mb-4">
                          <AvatarFallback className="text-2xl">
                            {userDisplayName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <p className="font-medium">{userDisplayName}</p>
                        <p className="text-sm text-gray-400 mt-1">
                          {isCameraOn ? 'Camera initializing...' : 'Camera is off'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between items-center text-sm">
                    <span>Camera Status:</span>
                    <div className="flex items-center gap-2">
                      {deviceInfo.camera.available ? (
                        <Badge variant="default" className="gap-1">
                          <CheckCircle className="w-3 h-3" />
                          Ready
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1">
                          <XCircle className="w-3 h-3" />
                          Not Available
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  {deviceInfo.camera.error && (
                    <Alert>
                      <Warning className="h-4 w-4" />
                      <AlertDescription>{deviceInfo.camera.error}</AlertDescription>
                    </Alert>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Microphone Test */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Microphone className="w-4 h-4" />
                    Microphone Test
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleToggleMicrophone}
                      className="gap-2"
                    >
                      {isMicOn ? (
                        <>
                          <Microphone className="w-4 h-4" />
                          On
                        </>
                      ) : (
                        <>
                          <MicrophoneSlash className="w-4 h-4" />
                          Off
                        </>
                      )}
                    </Button>
                    {availableDevices.audioDevices.length > 1 && (
                      <select
                        value={selectedAudioDevice}
                        onChange={(e) => handleDeviceChange(e.target.value, 'audio')}
                        className="text-sm border rounded px-2 py-1"
                      >
                        {availableDevices.audioDevices.map((device: any) => (
                          <option key={device.deviceId} value={device.deviceId}>
                            {device.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-4 border rounded-lg">
                    {isMicOn ? (
                      <div className="text-center">
                        <p className="text-sm font-medium mb-2">Speak to test your microphone</p>
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span>Audio Level:</span>
                            <span>{audioLevel}%</span>
                          </div>
                          <Progress value={audioLevel} className="h-2" />
                          {audioLevel > 20 && (
                            <p className="text-xs text-green-600">✓ Good audio level detected</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground">
                        <p className="text-sm">Microphone is turned off</p>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex justify-between items-center text-sm">
                    <span>Microphone Status:</span>
                    <div className="flex items-center gap-2">
                      {deviceInfo.microphone.available ? (
                        <Badge variant="default" className="gap-1">
                          <CheckCircle className="w-3 h-3" />
                          Ready
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1">
                          <XCircle className="w-3 h-3" />
                          Not Available
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  {deviceInfo.microphone.error && (
                    <Alert>
                      <Warning className="h-4 w-4" />
                      <AlertDescription>{deviceInfo.microphone.error}</AlertDescription>
                    </Alert>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Warnings */}
            {hasWarnings && (
              <Alert>
                <Warning className="h-4 w-4" />
                <AlertDescription>
                  Some devices are not working properly. You can still join the session, but other participants might not be able to see or hear you clearly.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          {!isLoading && (
            <>
              <Button variant="secondary" onClick={handleSkipTest}>
                Skip Test
              </Button>
              <Button onClick={handleJoinSession} className="gap-2" disabled={!canJoin}>
                <Play className="w-4 h-4" />
                Join Session
                {!canJoin && ' (No media available)'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}