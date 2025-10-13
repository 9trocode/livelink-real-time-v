import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Record, 
  Stop, 
  Play, 
  Pause, 
  Download, 
  Clock,
  HardDrive,
  Warning
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useKV } from '@github/spark/hooks'

interface Recording {
  id: string
  sessionId: string
  title: string
  duration: number
  size: number
  timestamp: number
  blob?: Blob
  url?: string
}

interface SessionRecorderProps {
  sessionId: string
  sessionTitle: string
  isHost: boolean
  stream?: MediaStream
  localStream?: MediaStream | null
}

export function SessionRecorder({ sessionId, sessionTitle, isHost, stream }: SessionRecorderProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [recordingDuration, setRecordingDuration] = useState(0)
  const [recordingSize, setRecordingSize] = useState(0)
  const [recordings, setRecordings] = useKV<Recording[]>(`recordings-${sessionId}`, [])
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordingChunksRef = useRef<Blob[]>([])
  const startTimeRef = useRef<number>(0)
  const durationIntervalRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      stopRecording()
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current)
      }
    }
  }, [])

  const startRecording = async () => {
    if (!stream || !isHost) {
      toast.error('Only hosts can start recording')
      return
    }

    try {
      // Check if MediaRecorder is supported
      if (!MediaRecorder.isTypeSupported('video/webm')) {
        toast.error('Recording is not supported in this browser')
        return
      }

      recordingChunksRef.current = []
      
      // Create MediaRecorder with the session stream
      const options = {
        mimeType: 'video/webm;codecs=vp9,opus',
        videoBitsPerSecond: 2500000, // 2.5 Mbps
        audioBitsPerSecond: 128000   // 128 kbps
      }

      mediaRecorderRef.current = new MediaRecorder(stream, options)
      
      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordingChunksRef.current.push(event.data)
          // Estimate recording size
          const totalSize = recordingChunksRef.current.reduce((acc, chunk) => acc + chunk.size, 0)
          setRecordingSize(totalSize)
        }
      }

      mediaRecorderRef.current.onstop = async () => {
        const recordingBlob = new Blob(recordingChunksRef.current, { type: 'video/webm' })
        const recordingUrl = URL.createObjectURL(recordingBlob)
        
        const newRecording: Recording = {
          id: `recording-${Date.now()}`,
          sessionId,
          title: `${sessionTitle} - ${new Date().toLocaleString()}`,
          duration: recordingDuration,
          size: recordingBlob.size,
          timestamp: Date.now(),
          blob: recordingBlob,
          url: recordingUrl
        }

        setRecordings(prev => [...(prev || []), newRecording])
        toast.success('Recording saved successfully!')
      }

      startTimeRef.current = Date.now()
      mediaRecorderRef.current.start(1000) // Collect data every second
      setIsRecording(true)
      setIsPaused(false)

      // Start duration timer
      durationIntervalRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000)
        setRecordingDuration(elapsed)
      }, 1000)

      toast.success('Recording started')
    } catch (error) {
      console.error('Failed to start recording:', error)
      toast.error('Failed to start recording')
    }
  }

  const pauseRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      if (isPaused) {
        mediaRecorderRef.current.resume()
        setIsPaused(false)
        toast.success('Recording resumed')
      } else {
        mediaRecorderRef.current.pause()
        setIsPaused(true)
        toast.success('Recording paused')
      }
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      setIsPaused(false)
      setRecordingDuration(0)
      
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current)
        durationIntervalRef.current = null
      }
      
      toast.success('Recording stopped')
    }
  }

  const downloadRecording = (recording: Recording) => {
    if (recording.url) {
      const a = document.createElement('a')
      a.href = recording.url
      a.download = `${recording.title}.webm`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      toast.success('Download started')
    }
  }

  const deleteRecording = (recordingId: string) => {
    setRecordings(prev => {
      const prevRecordings = prev || []
      const recording = prevRecordings.find(r => r.id === recordingId)
      if (recording?.url) {
        URL.revokeObjectURL(recording.url)
      }
      return prevRecordings.filter(r => r.id !== recordingId)
    })
    toast.success('Recording deleted')
  }

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const formatSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024)
    return `${mb.toFixed(1)} MB`
  }

  const canRecord = isHost && stream && !isRecording

  return (
    <div className="space-y-4">
      {/* Recording Controls */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Record className="w-5 h-5" />
            Session Recording
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isHost && (
            <Alert>
              <Warning className="h-4 w-4" />
              <AlertDescription className="text-white/80">
                Only the session host can control recordings
              </AlertDescription>
            </Alert>
          )}

          {/* Current Recording Status */}
          {isRecording && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                  <span className="font-medium text-white">
                    {isPaused ? 'Recording Paused' : 'Recording in Progress'}
                  </span>
                </div>
                <Badge variant="destructive">{formatDuration(recordingDuration)}</Badge>
              </div>
              
              <div className="flex items-center gap-2 text-sm text-white/70 mb-3">
                <HardDrive className="w-4 h-4" />
                <span>Size: {formatSize(recordingSize)}</span>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={pauseRecording}
                  className="gap-2 bg-white/5 border-white/20 text-white hover:bg-white/10"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-4 h-4" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4" />
                      Pause
                    </>
                  )}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={stopRecording}
                  className="gap-2"
                >
                  <Stop className="w-4 h-4" />
                  Stop Recording
                </Button>
              </div>
            </div>
          )}

          {/* Start Recording */}
          {!isRecording && (
            <div className="flex justify-center">
              <Button
                onClick={startRecording}
                disabled={!canRecord}
                className="gap-2 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white"
              >
                <Record className="w-4 h-4" />
                Start Recording
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recording History */}
      {recordings && recordings.length > 0 && (
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-white">Recording History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recordings.map((recording) => (
                <div 
                  key={recording.id}
                  className="flex items-center justify-between p-3 bg-white/5 rounded-lg"
                >
                  <div className="flex-1">
                    <h4 className="font-medium text-white text-sm">{recording.title}</h4>
                    <div className="flex items-center gap-4 text-xs text-white/60 mt-1">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDuration(recording.duration)}
                      </span>
                      <span className="flex items-center gap-1">
                        <HardDrive className="w-3 h-3" />
                        {formatSize(recording.size)}
                      </span>
                      <span>{new Date(recording.timestamp).toLocaleString()}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {recording.url && (
                      <video
                        src={recording.url}
                        className="w-16 h-12 object-cover rounded bg-black/50"
                        muted
                        preload="metadata"
                      />
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadRecording(recording)}
                      className="gap-2 bg-white/5 border-white/20 text-white hover:bg-white/10"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteRecording(recording.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}