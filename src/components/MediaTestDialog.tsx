import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Camera, 
  Microphone, 
  MicrophoneSlash, 
  VideoCamera, 
  CheckCircle, 
  XCircle,
  Warning,
  Play,
  Stop
} from '@phosphor-icons/react'
import { toast } from 'sonner'

interface MediaTestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onTestComplete?: (results: MediaTestResults) => void
}

export interface MediaTestResults {
  camera: {
    available: boolean
    deviceCount: number
    resolution: string
    error?: string
  }
  microphone: {
    available: boolean
    deviceCount: number
    level: number
    error?: string
  }
  network: {
    speed: 'fast' | 'medium' | 'slow'
    latency: number
  }
}

export function MediaTestDialog({ open, onOpenChange, onTestComplete }: MediaTestDialogProps) {
  const [currentTest, setCurrentTest] = useState<'camera' | 'microphone' | 'network' | 'complete'>('camera')
  const [testResults, setTestResults] = useState<Partial<MediaTestResults>>({})
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [audioLevel, setAudioLevel] = useState(0)
  const [isRecording, setIsRecording] = useState(false)
  const [networkProgress, setNetworkProgress] = useState(0)
  
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const micTestIntervalRef = useRef<number | null>(null)

  useEffect(() => {
    if (open) {
      startCameraTest()
    } else {
      cleanup()
    }
    
    return cleanup
  }, [open])

  const cleanup = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
      setStream(null)
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    if (micTestIntervalRef.current) {
      clearInterval(micTestIntervalRef.current)
      micTestIntervalRef.current = null
    }
    setAudioLevel(0)
    setIsRecording(false)
  }

  const startCameraTest = async () => {
    setCurrentTest('camera')
    try {
      // Request permissions first to get device labels
      await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      
      // Get available video devices
      const devices = await navigator.mediaDevices.enumerateDevices()
      const videoDevices = devices.filter(device => device.kind === 'videoinput')
      
      if (videoDevices.length === 0) {
        setTestResults(prev => ({
          ...prev,
          camera: {
            available: false,
            deviceCount: 0,
            resolution: 'N/A',
            error: 'No camera devices found'
          }
        }))
        setTimeout(() => startMicrophoneTest(), 2000)
        return
      }

      // Try to get video stream with higher quality settings
      const videoStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 30, min: 15 }
        },
        audio: false 
      })
      
      setStream(videoStream)
      
      if (videoRef.current) {
        videoRef.current.srcObject = videoStream
        // Ensure video plays
        videoRef.current.play().catch(console.error)
      }

      // Get actual resolution
      const videoTrack = videoStream.getVideoTracks()[0]
      const settings = videoTrack.getSettings()
      const resolution = `${settings.width}×${settings.height}`

      setTestResults(prev => ({
        ...prev,
        camera: {
          available: true,
          deviceCount: videoDevices.length,
          resolution: resolution,
        }
      }))

      toast.success('Camera test completed successfully')
      setTimeout(() => startMicrophoneTest(), 2000)

    } catch (error: any) {
      console.error('Camera test failed:', error)
      let errorMessage = 'Camera access denied'
      
      if (error.name === 'NotAllowedError') {
        errorMessage = 'Camera permission denied. Please allow camera access and try again.'
      } else if (error.name === 'NotFoundError') {
        errorMessage = 'No camera found. Please connect a camera and try again.'
      } else if (error.name === 'NotReadableError') {
        errorMessage = 'Camera is already in use by another application.'
      }
      
      setTestResults(prev => ({
        ...prev,
        camera: {
          available: false,
          deviceCount: 0,
          resolution: 'N/A',
          error: errorMessage
        }
      }))
      setTimeout(() => startMicrophoneTest(), 2000)
    }
  }

  const startMicrophoneTest = async () => {
    setCurrentTest('microphone')
    try {
      // Get available audio devices
      const devices = await navigator.mediaDevices.enumerateDevices()
      const audioDevices = devices.filter(device => device.kind === 'audioinput')
      
      if (audioDevices.length === 0) {
        setTestResults(prev => ({
          ...prev,
          microphone: {
            available: false,
            deviceCount: 0,
            level: 0,
            error: 'No microphone devices found'
          }
        }))
        setTimeout(() => startNetworkTest(), 2000)
        return
      }

      // Try to get audio stream
      const audioStream = await navigator.mediaDevices.getUserMedia({ 
        audio: true,
        video: false 
      })
      
      // Set up audio analysis
      audioContextRef.current = new AudioContext()
      const source = audioContextRef.current.createMediaStreamSource(audioStream)
      analyserRef.current = audioContextRef.current.createAnalyser()
      analyserRef.current.fftSize = 256
      source.connect(analyserRef.current)

      setIsRecording(true)
      
      // Monitor audio level
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount)
      let maxLevel = 0

      micTestIntervalRef.current = window.setInterval(() => {
        if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArray)
          const average = dataArray.reduce((a, b) => a + b) / dataArray.length
          const level = Math.round((average / 255) * 100)
          setAudioLevel(level)
          maxLevel = Math.max(maxLevel, level)
        }
      }, 100)

      // Stop test after 3 seconds
      setTimeout(() => {
        setIsRecording(false)
        audioStream.getTracks().forEach(track => track.stop())
        
        if (micTestIntervalRef.current) {
          clearInterval(micTestIntervalRef.current)
          micTestIntervalRef.current = null
        }

        setTestResults(prev => ({
          ...prev,
          microphone: {
            available: true,
            deviceCount: audioDevices.length,
            level: maxLevel,
          }
        }))

        if (maxLevel < 10) {
          toast.warning('Low microphone level detected. Please check your microphone.')
        } else {
          toast.success('Microphone test completed successfully')
        }
        
        setTimeout(() => startNetworkTest(), 1000)
      }, 3000)

    } catch (error: any) {
      console.error('Microphone test failed:', error)
      setTestResults(prev => ({
        ...prev,
        microphone: {
          available: false,
          deviceCount: 0,
          level: 0,
          error: error.message || 'Microphone access denied'
        }
      }))
      setTimeout(() => startNetworkTest(), 2000)
    }
  }

  const startNetworkTest = async () => {
    setCurrentTest('network')
    setNetworkProgress(0)
    
    try {
      const startTime = Date.now()
      
      // Simulate network test with progress
      const progressInterval = setInterval(() => {
        setNetworkProgress(prev => Math.min(prev + 10, 90))
      }, 100)

      // Simple latency test (ping to current host)
      const latencyStart = performance.now()
      await fetch(window.location.origin + '/health', { method: 'HEAD' })
      const latency = Math.round(performance.now() - latencyStart)
      
      clearInterval(progressInterval)
      setNetworkProgress(100)

      // Determine network speed based on latency
      const speed = latency < 100 ? 'fast' : latency < 300 ? 'medium' : 'slow'

      setTestResults(prev => ({
        ...prev,
        network: {
          speed,
          latency
        }
      }))

      toast.success('Network test completed successfully')
      setTimeout(() => setCurrentTest('complete'), 1000)

    } catch (error) {
      console.error('Network test failed:', error)
      setTestResults(prev => ({
        ...prev,
        network: {
          speed: 'slow' as const,
          latency: 999
        }
      }))
      setTimeout(() => setCurrentTest('complete'), 1000)
    }
  }

  const handleComplete = () => {
    if (onTestComplete && testResults.camera && testResults.microphone && testResults.network) {
      onTestComplete({
        camera: testResults.camera,
        microphone: testResults.microphone,
        network: testResults.network
      })
    }
    onOpenChange(false)
  }

  const getStatusIcon = (available?: boolean, error?: string) => {
    if (error) return <XCircle className="w-5 h-5 text-destructive" />
    if (available) return <CheckCircle className="w-5 h-5 text-green-500" />
    return <Warning className="w-5 h-5 text-yellow-500" />
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Media & Connection Test</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Camera Test */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="w-5 h-5" />
                Camera Test
                {testResults.camera && getStatusIcon(testResults.camera.available, testResults.camera.error)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentTest === 'camera' && (
                <div className="space-y-4">
                  <div className="aspect-video bg-gray-900 rounded-lg overflow-hidden">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-center">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Testing camera access...</p>
                  </div>
                </div>
              )}
              
              {testResults.camera && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Status:</span>
                    <Badge variant={testResults.camera.available ? 'default' : 'destructive'}>
                      {testResults.camera.available ? 'Available' : 'Not Available'}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Devices found:</span>
                    <span className="text-sm font-medium">{testResults.camera.deviceCount}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Resolution:</span>
                    <span className="text-sm font-medium">{testResults.camera.resolution}</span>
                  </div>
                  {testResults.camera.error && (
                    <Alert>
                      <Warning className="h-4 w-4" />
                      <AlertDescription>{testResults.camera.error}</AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Microphone Test */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Microphone className="w-5 h-5" />
                Microphone Test
                {testResults.microphone && getStatusIcon(testResults.microphone.available, testResults.microphone.error)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentTest === 'microphone' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-4 p-6 border rounded-lg">
                    {isRecording ? (
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                        <span className="text-sm font-medium">Recording... Speak now!</span>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">Preparing microphone test...</span>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Audio Level:</span>
                      <span>{audioLevel}%</span>
                    </div>
                    <Progress value={audioLevel} className="h-2" />
                  </div>
                </div>
              )}
              
              {testResults.microphone && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Status:</span>
                    <Badge variant={testResults.microphone.available ? 'default' : 'destructive'}>
                      {testResults.microphone.available ? 'Available' : 'Not Available'}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Devices found:</span>
                    <span className="text-sm font-medium">{testResults.microphone.deviceCount}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Peak level:</span>
                    <Badge variant={testResults.microphone.level > 20 ? 'default' : 'secondary'}>
                      {testResults.microphone.level}%
                    </Badge>
                  </div>
                  {testResults.microphone.error && (
                    <Alert>
                      <Warning className="h-4 w-4" />
                      <AlertDescription>{testResults.microphone.error}</AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Network Test */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <VideoCamera className="w-5 h-5" />
                Network Test
                {testResults.network && <CheckCircle className="w-5 h-5 text-green-500" />}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentTest === 'network' && (
                <div className="space-y-4">
                  <div className="text-center">
                    <div className="text-sm text-muted-foreground mb-2">Testing connection quality...</div>
                    <Progress value={networkProgress} className="h-2" />
                  </div>
                </div>
              )}
              
              {testResults.network && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Connection speed:</span>
                    <Badge variant={
                      testResults.network.speed === 'fast' ? 'default' : 
                      testResults.network.speed === 'medium' ? 'secondary' : 'destructive'
                    }>
                      {testResults.network.speed.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Latency:</span>
                    <span className="text-sm font-medium">{testResults.network.latency}ms</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Complete */}
          {currentTest === 'complete' && (
            <div className="text-center py-6">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Test Complete!</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Your camera and microphone are ready for video calls.
              </p>
              <Button onClick={handleComplete} className="gap-2">
                <Play className="w-4 h-4" />
                Continue to Session
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}