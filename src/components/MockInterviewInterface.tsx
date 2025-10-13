import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { 
  Clock, 
  Play, 
  Pause, 
  SkipForward, 
  ArrowLeft,
  Lightbulb,
  FileText,
  CheckCircle,
  Sparkle,
  Microphone,
  MicrophoneSlash
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { MockInterviewConfig, InterviewQuestion } from './MockInterviewSetup'

interface MockInterviewInterfaceProps {
  config: MockInterviewConfig
  questions: InterviewQuestion[]
  onComplete: (results: InterviewResults) => void
  onExit: () => void
}

export interface InterviewResults {
  totalTime: number
  questionsAnswered: number
  answers: {
    questionId: string
    answer: string
    timeSpent: number
    hintsUsed: number
  }[]
  notes: string
}

export function MockInterviewInterface({ config, questions, onComplete, onExit }: MockInterviewInterfaceProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState('')
  const [timeElapsed, setTimeElapsed] = useState(0)
  const [questionTimeElapsed, setQuestionTimeElapsed] = useState(0)
  const [isActive, setIsActive] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [hintsRevealed, setHintsRevealed] = useState<Record<string, number>>({})
  const [isRecording, setIsRecording] = useState(false)
  const [audioLevel, setAudioLevel] = useState(0)

  const intervalRef = useRef<number | null>(null)
  const questionIntervalRef = useRef<number | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const currentQuestion = questions[currentQuestionIndex]
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100
  const timeLimit = currentQuestion?.timeLimit ? currentQuestion.timeLimit * 60 : null

  useEffect(() => {
    if (isActive && !isPaused) {
      intervalRef.current = window.setInterval(() => {
        setTimeElapsed(prev => prev + 1)
      }, 1000)
      
      questionIntervalRef.current = window.setInterval(() => {
        setQuestionTimeElapsed(prev => prev + 1)
      }, 1000)
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      if (questionIntervalRef.current) {
        clearInterval(questionIntervalRef.current)
        questionIntervalRef.current = null
      }
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (questionIntervalRef.current) clearInterval(questionIntervalRef.current)
    }
  }, [isActive, isPaused])

  useEffect(() => {
    // Auto-start the interview
    setIsActive(true)
  }, [])

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      
      // Set up audio analysis for visual feedback
      audioContextRef.current = new AudioContext()
      const source = audioContextRef.current.createMediaStreamSource(stream)
      analyserRef.current = audioContextRef.current.createAnalyser()
      analyserRef.current.fftSize = 256
      source.connect(analyserRef.current)

      setIsRecording(true)
      
      // Monitor audio level
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount)
      const updateAudioLevel = () => {
        if (analyserRef.current && isRecording) {
          analyserRef.current.getByteFrequencyData(dataArray)
          const average = dataArray.reduce((a, b) => a + b) / dataArray.length
          const level = Math.round((average / 255) * 100)
          setAudioLevel(level)
          requestAnimationFrame(updateAudioLevel)
        }
      }
      updateAudioLevel()
      
      toast.success('Recording started - speak your answer')
    } catch (error) {
      console.error('Failed to start recording:', error)
      toast.error('Failed to access microphone')
    }
  }

  const handleStopRecording = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    setIsRecording(false)
    setAudioLevel(0)
    toast.success('Recording stopped')
  }

  const handleAnswerChange = (value: string) => {
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: value
    }))
  }

  const handleRevealHint = () => {
    const questionId = currentQuestion.id
    const currentHints = hintsRevealed[questionId] || 0
    if (currentHints < currentQuestion.followUpHints.length) {
      setHintsRevealed(prev => ({
        ...prev,
        [questionId]: currentHints + 1
      }))
      toast.info(`Hint revealed (${currentHints + 1}/${currentQuestion.followUpHints.length})`)
    }
  }

  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1)
      setQuestionTimeElapsed(0)
      setHintsRevealed(prev => ({ ...prev, [currentQuestion.id]: 0 }))
    } else {
      handleCompleteInterview()
    }
  }

  const handlePrevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1)
      setQuestionTimeElapsed(0)
    }
  }

  const togglePause = () => {
    setIsPaused(!isPaused)
    toast.info(isPaused ? 'Interview resumed' : 'Interview paused')
  }

  const handleCompleteInterview = () => {
    setIsActive(false)
    
    // Calculate results
    const results: InterviewResults = {
      totalTime: timeElapsed,
      questionsAnswered: Object.keys(answers).length,
      answers: questions.map(q => ({
        questionId: q.id,
        answer: answers[q.id] || '',
        timeSpent: q.timeLimit ? Math.min(questionTimeElapsed, q.timeLimit * 60) : questionTimeElapsed,
        hintsUsed: hintsRevealed[q.id] || 0
      })),
      notes
    }
    
    onComplete(results)
    toast.success('Interview completed!')
  }

  const getQuestionTypeColor = (type: string) => {
    switch (type) {
      case 'technical': return 'bg-blue-500'
      case 'behavioral': return 'bg-green-500'
      case 'situational': return 'bg-purple-500'
      default: return 'bg-gray-500'
    }
  }

  const isTimeWarning = timeLimit && questionTimeElapsed > timeLimit * 0.8
  const isTimeUp = timeLimit && questionTimeElapsed >= timeLimit

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={onExit} className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Exit Interview
            </Button>
            <div>
              <h1 className="text-xl font-semibold">{config.role} Interview</h1>
              <p className="text-sm text-muted-foreground">
                Question {currentQuestionIndex + 1} of {questions.length}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm text-muted-foreground">Total Time</div>
              <div className="font-mono text-lg">{formatTime(timeElapsed)}</div>
            </div>
            <Button variant="outline" size="sm" onClick={togglePause} className="gap-2">
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {isPaused ? 'Resume' : 'Pause'}
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Question Area */}
          <div className="lg:col-span-2 space-y-6">
            {/* Progress */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Progress</span>
                  <span className="text-sm text-muted-foreground">{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="h-2" />
              </CardContent>
            </Card>

            {/* Current Question */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="gap-1">
                      <div className={`w-2 h-2 rounded-full ${getQuestionTypeColor(currentQuestion.type)}`} />
                      {currentQuestion.type}
                    </Badge>
                    <Badge variant="secondary">{currentQuestion.difficulty}</Badge>
                  </div>
                  
                  {timeLimit && (
                    <div className={`text-right ${isTimeWarning ? 'text-orange-500' : ''} ${isTimeUp ? 'text-red-500' : ''}`}>
                      <div className="text-xs">Time for this question</div>
                      <div className="font-mono">
                        {formatTime(questionTimeElapsed)} / {formatTime(timeLimit)}
                      </div>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold mb-3">{currentQuestion.question}</h3>
                </div>

                {/* Voice Recording Controls */}
                <div className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Voice Answer</span>
                    <Button
                      variant={isRecording ? 'destructive' : 'default'}
                      size="sm"
                      onClick={isRecording ? handleStopRecording : handleStartRecording}
                      className="gap-2"
                    >
                      {isRecording ? (
                        <>
                          <MicrophoneSlash className="w-4 h-4" />
                          Stop Recording
                        </>
                      ) : (
                        <>
                          <Microphone className="w-4 h-4" />
                          Start Recording
                        </>
                      )}
                    </Button>
                  </div>
                  
                  {isRecording && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                        <span className="text-sm text-red-500">Recording...</span>
                      </div>
                      <Progress value={audioLevel} className="h-1" />
                    </div>
                  )}
                </div>

                {/* Text Answer */}
                <div>
                  <label className="text-sm font-medium mb-2 block">Written Notes</label>
                  <Textarea
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleAnswerChange(e.target.value)}
                    placeholder="Type your answer or key points here..."
                    className="min-h-[120px] resize-none"
                    disabled={isPaused}
                  />
                </div>

                {/* Hints */}
                {currentQuestion.followUpHints.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Need a hint?</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRevealHint}
                        disabled={
                          (hintsRevealed[currentQuestion.id] || 0) >= currentQuestion.followUpHints.length ||
                          isPaused
                        }
                        className="gap-2"
                      >
                        <Lightbulb className="w-4 h-4" />
                        Reveal Hint ({(hintsRevealed[currentQuestion.id] || 0)}/{currentQuestion.followUpHints.length})
                      </Button>
                    </div>
                    
                    {(hintsRevealed[currentQuestion.id] || 0) > 0 && (
                      <div className="space-y-1">
                        {currentQuestion.followUpHints.slice(0, hintsRevealed[currentQuestion.id] || 0).map((hint, index) => (
                          <div key={index} className="bg-blue-50 border-l-4 border-blue-400 p-3 text-sm">
                            <strong>Hint {index + 1}:</strong> {hint}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Navigation */}
                <div className="flex justify-between pt-4">
                  <Button
                    variant="outline"
                    onClick={handlePrevQuestion}
                    disabled={currentQuestionIndex === 0 || isPaused}
                    className="gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Previous
                  </Button>
                  
                  <Button
                    onClick={handleNextQuestion}
                    disabled={isPaused}
                    className="gap-2"
                  >
                    {currentQuestionIndex === questions.length - 1 ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        Complete Interview
                      </>
                    ) : (
                      <>
                        Next Question
                        <SkipForward className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Interview Notes */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Interview Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Take notes about your answers, thoughts, or areas for improvement..."
                  className="min-h-[200px] resize-none"
                  disabled={isPaused}
                />
              </CardContent>
            </Card>

            {/* Evaluation Criteria */}
            {currentQuestion.evaluationCriteria.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkle className="w-4 h-4" />
                    What They're Looking For
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm">
                    {currentQuestion.evaluationCriteria.map((criteria, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                        {criteria}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Question Overview */}
            <Card>
              <CardHeader>
                <CardTitle>Question Overview</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {questions.map((question, index) => (
                    <div
                      key={question.id}
                      className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors ${
                        index === currentQuestionIndex
                          ? 'bg-primary text-primary-foreground'
                          : index < currentQuestionIndex
                          ? 'bg-green-50 border border-green-200'
                          : 'bg-muted/50'
                      }`}
                      onClick={() => !isPaused && setCurrentQuestionIndex(index)}
                    >
                      <span className="text-sm font-medium">Q{index + 1}</span>
                      <div className="flex items-center gap-1">
                        <div className={`w-2 h-2 rounded-full ${getQuestionTypeColor(question.type)}`} />
                        {answers[question.id] && <CheckCircle className="w-3 h-3 text-green-500" />}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}