import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Record, 
  Stop, 
  Play, 
  Pause, 
  Download,
  FileVideo,
  Warning,
  CheckCircle,
  Clock
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useKV } from '@github/spark/hooks'

interface SessionRecorderProps {
  sessionId: string
  isHost: boolean
  localStream?: MediaStream | null
  onRecordingStateChange?: (isRecording: boolean) => void
}

export interface RecordingMetadata {
  id: string
  sessionId: string
  filename: string
  duration: number
  size: number
  timestamp: number
  type: 'video' | 'audio'
}

export function SessionRecorder({ sessionId, isHost, localStream, onRecordingStateChange }: SessionRecorderProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [recordings, setRecordings] = useKV<RecordingMetadata[]>(`session_recordings_${sessionId}`, [])
  const [isProcessing, setIsProcessing] = useState(false)
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    if (isRecording && !isPaused) {
      timerRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1)
      }, 1000)
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [isRecording, isPaused])

  const formatTime = (seconds: number): string => {
    const hrs = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const startRecording = async () => {
    try {
      if (!localStream) {
        toast.error('No media stream available for recording')
        return
      }

      // Check if browser supports MediaRecorder
      if (!MediaRecorder.isTypeSupported('video/webm')) {
        toast.error('Video recording not supported in this browser')
        return
      }

      chunksRef.current = []
      const mediaRecorder = new MediaRecorder(localStream, {
        mimeType: 'video/webm'
      })

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' })
        setRecordedBlob(blob)
        setIsProcessing(false)
        toast.success('Recording saved successfully')
      }

      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event)
        toast.error('Recording failed')
        setIsRecording(false)
        setIsProcessing(false)
      }

      mediaRecorderRef.current = mediaRecorder
      mediaRecorder.start(1000) // Collect data every second
      
      setIsRecording(true)
      setRecordingTime(0)
      setRecordedBlob(null)
      onRecordingStateChange?.(true)
      
      toast.success('Recording started')

    } catch (error) {
      console.error('Error starting recording:', error)
      toast.error('Failed to start recording')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      setIsProcessing(true)
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      setIsPaused(false)
      onRecordingStateChange?.(false)
    }
  }

  const pauseRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      if (isPaused) {
        mediaRecorderRef.current.resume()
        setIsPaused(false)
        toast.info('Recording resumed')
      } else {
        mediaRecorderRef.current.pause()
        setIsPaused(true)
        toast.info('Recording paused')
      }
    }
  }

  const saveRecording = async () => {
    if (!recordedBlob) return

    try {
      const recordingId = `recording_${Date.now()}`
      const filename = `session_${sessionId}_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.webm`
      
      // Create recording metadata
      const metadata: RecordingMetadata = {
        id: recordingId,
        sessionId,
        filename,
        duration: recordingTime,
        size: recordedBlob.size,
        timestamp: Date.now(),
        type: 'video'
      }

      // Store the blob data in KV storage (for demo purposes)
      // In production, you'd upload to a proper file storage service
      const reader = new FileReader()
      reader.onload = async () => {
        const arrayBuffer = reader.result as ArrayBuffer
        const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)))
        
        // Store recording data and metadata
        await window.spark.kv.set(`recording_data_${recordingId}`, base64)
        
        // Add to recordings list
        setRecordings(current => [...(current || []), metadata])
        
        toast.success('Recording saved to session')
        setRecordedBlob(null)
        setRecordingTime(0)
      }
      reader.readAsArrayBuffer(recordedBlob)

    } catch (error) {
      console.error('Error saving recording:', error)
      toast.error('Failed to save recording')
    }
  }

  const downloadRecording = (recording: RecordingMetadata) => {
    const downloadFromStorage = async () => {
      try {
        // Get the recording data from storage
        const base64Data = await window.spark.kv.get<string>(`recording_data_${recording.id}`)
        if (!base64Data) {
          toast.error('Recording data not found')
          return
        }

        // Convert base64 back to blob
        const binaryString = atob(base64Data)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        const blob = new Blob([bytes], { type: 'video/webm' })

        // Create download link
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = recording.filename
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)

        toast.success('Recording downloaded')
      } catch (error) {
        console.error('Error downloading recording:', error)
        toast.error('Failed to download recording')
      }
    }

    downloadFromStorage()
  }

  const deleteRecording = async (recordingId: string) => {
    try {
      // Remove from storage
      await window.spark.kv.delete(`recording_data_${recordingId}`)
      
      // Remove from recordings list
      setRecordings(current => (current || []).filter(r => r.id !== recordingId))
      
      toast.success('Recording deleted')
    } catch (error) {
      console.error('Error deleting recording:', error)
      toast.error('Failed to delete recording')
    }
  }

  const formatFileSize = (bytes: number): string => {
    const mb = bytes / (1024 * 1024)
    return mb > 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`
  }

  // Only show recording controls to host
  if (!isHost) {
    return null
  }

  return (
    <div className="space-y-4">
      {/* Recording Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileVideo className="w-5 h-5" />
            Session Recording
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Recording Status */}
          {(isRecording || recordedBlob) && (
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div className="flex items-center gap-3">
                {isRecording && (
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${isPaused ? 'bg-orange-500' : 'bg-red-500 animate-pulse'}`} />
                    <span className="font-medium">
                      {isPaused ? 'Paused' : 'Recording'}
                    </span>
                  </div>
                )}
                {recordedBlob && (
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="font-medium">Recording Complete</span>
                  </div>
                )}
                {isProcessing && (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span className="font-medium">Processing...</span>
                  </div>
                )}
              </div>
              
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span className="font-mono">{formatTime(recordingTime)}</span>
              </div>
            </div>
          )}

          {/* Control Buttons */}
          <div className="flex gap-2">
            {!isRecording && !recordedBlob && (
              <Button onClick={startRecording} className="gap-2" disabled={!localStream}>
                <Record className="w-4 h-4" />
                Start Recording
              </Button>
            )}
            
            {isRecording && (
              <>
                <Button 
                  variant="outline" 
                  onClick={pauseRecording} 
                  className="gap-2"
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {isPaused ? 'Resume' : 'Pause'}
                </Button>
                
                <Button 
                  variant="destructive" 
                  onClick={stopRecording} 
                  className="gap-2"
                  disabled={isProcessing}
                >
                  <Stop className="w-4 h-4" />
                  Stop Recording
                </Button>
              </>
            )}
            
            {recordedBlob && (
              <>
                <Button onClick={saveRecording} className="gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Save Recording
                </Button>
                
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setRecordedBlob(null)
                    setRecordingTime(0)
                  }}
                  className="gap-2"
                >
                  <Stop className="w-4 h-4" />
                  Discard
                </Button>
              </>
            )}
          </div>

          {/* Recording Info */}
          {!localStream && (
            <Alert>
              <Warning className="h-4 w-4" />
              <AlertDescription>
                Camera access is required for recording. Please enable your camera to start recording.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Saved Recordings */}
      {recordings && recordings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileVideo className="w-5 h-5" />
              Saved Recordings ({recordings.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recordings.map((recording) => (
              <div
                key={recording.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <FileVideo className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <div className="font-medium text-sm">{recording.filename}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatTime(recording.duration)} • {formatFileSize(recording.size)} • {' '}
                      {new Date(recording.timestamp).toLocaleString()}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => downloadRecording(recording)}
                    className="gap-1"
                  >
                    <Download className="w-3 h-3" />
                    Download
                  </Button>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteRecording(recording.id)}
                    className="gap-1 text-destructive hover:text-destructive"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}