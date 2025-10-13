import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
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
  Eye,
  EyeSlash,
  Gear,
  SpeakerHigh
} from '@phosphor-icons/react'
import { toast } from 'sonner'

interface DeviceInfo {
  deviceId: string
  label: string
  kind: MediaDeviceKind
}

interface MediaQualitySettings {
  video: {
    resolution: '720p' | '1080p' | '4k'
    frameRate: 15 | 30 | 60
  }
  audio: {
    sampleRate: 44100 | 48000
    echoCancellation: boolean
    noiseSuppression: boolean
  }
}

interface EnhancedMediaTestProps {
  userDisplayName: string
  onTestComplete: (stream: MediaStream | null, settings: MediaQualitySettings) => void
  onClose: () => void
}

export function EnhancedMediaTest({ userDisplayName, onTestComplete, onClose }: EnhancedMediaTestProps) {
  const [videoDevices, setVideoDevices] = useState<DeviceInfo[]>([])
  const [audioInputDevices, setAudioInputDevices] = useState<DeviceInfo[]>([])
  const [audioOutputDevices, setAudioOutputDevices] = useState<DeviceInfo[]>([])
  
  const [selectedVideoDevice, setSelectedVideoDevice] = useState<string>('')
  const [selectedAudioInput, setSelectedAudioInput] = useState<string>('')
  const [selectedAudioOutput, setSelectedAudioOutput] = useState<string>('')
  
  const [currentStream, setCurrentStream] = useState<MediaStream | null>(null)
  const [isCameraOn, setIsCameraOn] = useState(true)
  const [isMicOn, setIsMicOn] = useState(true)
  const [audioLevel, setAudioLevel] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  
  const [qualitySettings, setQualitySettings] = useState<MediaQualitySettings>({
    video: { resolution: '720p', frameRate: 30 },
    audio: { sampleRate: 48000, echoCancellation: true, noiseSuppression: true }
  })

  const videoRef = useRef<HTMLVideoElement>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const testAudioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    initializeDevices()
    return cleanup
  }, [])

  useEffect(() => {
    if (selectedVideoDevice || selectedAudioInput) {
      updateMediaStream()
    }
  }, [selectedVideoDevice, selectedAudioInput, isCameraOn, isMicOn, qualitySettings])

  const cleanup = () => {
    if (currentStream) {
      currentStream.getTracks().forEach(track => track.stop())
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
    }
  }

  const initializeDevices = async () => {
    try {
      // Request permissions first
      const permissionStream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      })
      permissionStream.getTracks().forEach(track => track.stop())

      // Enumerate devices
      const devices = await navigator.mediaDevices.enumerateDevices()
      
      const videoDevs = devices
        .filter(device => device.kind === 'videoinput')
        .map(device => ({
          deviceId: device.deviceId,
          label: device.label || `Camera ${device.deviceId.slice(0, 8)}`,
          kind: device.kind
        }))

      const audioInputDevs = devices
        .filter(device => device.kind === 'audioinput')
        .map(device => ({
          deviceId: device.deviceId,
          label: device.label || `Microphone ${device.deviceId.slice(0, 8)}`,
          kind: device.kind
        }))

      const audioOutputDevs = devices
        .filter(device => device.kind === 'audiooutput')
        .map(device => ({
          deviceId: device.deviceId,
          label: device.label || `Speaker ${device.deviceId.slice(0, 8)}`,
          kind: device.kind
        }))

      setVideoDevices(videoDevs)
      setAudioInputDevices(audioInputDevs)
      setAudioOutputDevices(audioOutputDevs)

      // Set default devices
      if (videoDevs.length > 0) setSelectedVideoDevice(videoDevs[0].deviceId)
      if (audioInputDevs.length > 0) setSelectedAudioInput(audioInputDevs[0].deviceId)
      if (audioOutputDevs.length > 0) setSelectedAudioOutput(audioOutputDevs[0].deviceId)

      setIsLoading(false)
    } catch (error) {
      console.error('Failed to initialize devices:', error)
      toast.error('Failed to access media devices')
      setIsLoading(false)
    }
  }

  const getVideoConstraints = () => {
    const { resolution, frameRate } = qualitySettings.video
    const constraints: any = {
      deviceId: selectedVideoDevice ? { exact: selectedVideoDevice } : undefined,
      frameRate: { ideal: frameRate }
    }

    switch (resolution) {
      case '4k':
        constraints.width = { ideal: 3840 }
        constraints.height = { ideal: 2160 }
        break
      case '1080p':
        constraints.width = { ideal: 1920 }
        constraints.height = { ideal: 1080 }
        break
      case '720p':
      default:
        constraints.width = { ideal: 1280 }
        constraints.height = { ideal: 720 }
        break
    }

    return constraints
  }

  const getAudioConstraints = () => {
    const { sampleRate, echoCancellation, noiseSuppression } = qualitySettings.audio
    return {
      deviceId: selectedAudioInput ? { exact: selectedAudioInput } : undefined,
      sampleRate: { ideal: sampleRate },
      echoCancellation,
      noiseSuppression,
      autoGainControl: true
    }
  }

  const updateMediaStream = async () => {
    try {
      if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop())
      }

      const constraints: MediaStreamConstraints = {
        video: isCameraOn ? getVideoConstraints() : false,
        audio: isMicOn ? getAudioConstraints() : false
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      setCurrentStream(stream)

      if (videoRef.current && isCameraOn) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }

      // Set up audio monitoring
      if (isMicOn && stream.getAudioTracks().length > 0) {
        setupAudioMonitoring(stream)
      }
    } catch (error) {
      console.error('Failed to get media stream:', error)
      toast.error('Failed to access selected devices')
    }
  }

  const setupAudioMonitoring = (stream: MediaStream) => {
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
      
      const updateLevel = () => {
        if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArray)
          const average = dataArray.reduce((a, b) => a + b) / dataArray.length
          setAudioLevel(Math.round((average / 255) * 100))
          requestAnimationFrame(updateLevel)
        }
      }
      updateLevel()
    } catch (error) {
      console.error('Failed to set up audio monitoring:', error)
    }
  }

  const testSpeakers = () => {
    if (testAudioRef.current && selectedAudioOutput) {
      // Create a test tone
      const audioContext = new AudioContext()
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)
      
      oscillator.frequency.value = 440 // A4 note
      gainNode.gain.value = 0.1
      
      oscillator.start()
      setTimeout(() => {
        oscillator.stop()
        audioContext.close()
      }, 1000)
      
      toast.success('Playing test tone through selected speakers')
    }
  }

  const handleComplete = () => {
    onTestComplete(currentStream, qualitySettings)
  }

  if (isLoading) {
    return (
      <Card className="glass-card max-w-2xl mx-auto">
        <CardContent className="p-8">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-white/80">Initializing devices...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <VideoCamera className="w-5 h-5" />
            Camera & Audio Test
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Video Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-white flex items-center gap-2">
                <Camera className="w-4 h-4" />
                Camera Settings
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCameraOn(!isCameraOn)}
                className="gap-2 bg-white/5 border-white/20 text-white hover:bg-white/10"
              >
                {isCameraOn ? <Eye className="w-4 h-4" /> : <EyeSlash className="w-4 h-4" />}
                {isCameraOn ? 'On' : 'Off'}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm text-white/70">Camera Device</label>
                <Select value={selectedVideoDevice} onValueChange={setSelectedVideoDevice}>
                  <SelectTrigger className="bg-white/5 border-white/20 text-white">
                    <SelectValue placeholder="Select camera" />
                  </SelectTrigger>
                  <SelectContent>
                    {videoDevices.map(device => (
                      <SelectItem key={device.deviceId} value={device.deviceId}>
                        {device.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-white/70">Video Quality</label>
                <Select 
                  value={qualitySettings.video.resolution} 
                  onValueChange={(value: any) => 
                    setQualitySettings(prev => ({
                      ...prev,
                      video: { ...prev.video, resolution: value }
                    }))
                  }
                >
                  <SelectTrigger className="bg-white/5 border-white/20 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="720p">720p HD</SelectItem>
                    <SelectItem value="1080p">1080p Full HD</SelectItem>
                    <SelectItem value="4k">4K Ultra HD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Video Preview */}
            <div className="aspect-video bg-black/50 rounded-xl overflow-hidden relative">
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
                      <AvatarFallback className="text-2xl bg-white/10">
                        {userDisplayName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <p className="font-medium">{userDisplayName}</p>
                    <p className="text-sm text-white/60 mt-1">
                      {isCameraOn ? 'Camera initializing...' : 'Camera is off'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Audio Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-white flex items-center gap-2">
                <Microphone className="w-4 h-4" />
                Audio Settings
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsMicOn(!isMicOn)}
                className="gap-2 bg-white/5 border-white/20 text-white hover:bg-white/10"
              >
                {isMicOn ? <Microphone className="w-4 h-4" /> : <MicrophoneSlash className="w-4 h-4" />}
                {isMicOn ? 'On' : 'Off'}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm text-white/70">Microphone</label>
                <Select value={selectedAudioInput} onValueChange={setSelectedAudioInput}>
                  <SelectTrigger className="bg-white/5 border-white/20 text-white">
                    <SelectValue placeholder="Select microphone" />
                  </SelectTrigger>
                  <SelectContent>
                    {audioInputDevices.map(device => (
                      <SelectItem key={device.deviceId} value={device.deviceId}>
                        {device.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-white/70">Speakers</label>
                <div className="flex gap-2">
                  <Select value={selectedAudioOutput} onValueChange={setSelectedAudioOutput}>
                    <SelectTrigger className="bg-white/5 border-white/20 text-white">
                      <SelectValue placeholder="Select speakers" />
                    </SelectTrigger>
                    <SelectContent>
                      {audioOutputDevices.map(device => (
                        <SelectItem key={device.deviceId} value={device.deviceId}>
                          {device.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={testSpeakers}
                    className="bg-white/5 border-white/20 text-white hover:bg-white/10"
                  >
                    <SpeakerHigh className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-white/70">Audio Quality</label>
                <Select 
                  value={qualitySettings.audio.sampleRate.toString()}
                  onValueChange={(value) => 
                    setQualitySettings(prev => ({
                      ...prev,
                      audio: { ...prev.audio, sampleRate: parseInt(value) as 44100 | 48000 }
                    }))
                  }
                >
                  <SelectTrigger className="bg-white/5 border-white/20 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="44100">44.1 kHz</SelectItem>
                    <SelectItem value="48000">48 kHz</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Audio Level */}
            {isMicOn && (
              <div className="p-4 bg-white/5 rounded-xl">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-white/70">Audio Level:</span>
                  <span className="text-white">{audioLevel}%</span>
                </div>
                <Progress value={audioLevel} className="h-2" />
                {audioLevel > 20 && (
                  <p className="text-xs text-green-400 mt-2">✓ Good audio level detected</p>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-between pt-4">
            <Button
              variant="outline"
              onClick={onClose}
              className="bg-white/5 border-white/20 text-white hover:bg-white/10"
            >
              Cancel
            </Button>
            <Button
              onClick={handleComplete}
              className="bg-gradient-to-r from-primary to-accent text-white gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              Start Session
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}