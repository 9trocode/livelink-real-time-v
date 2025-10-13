import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Textarea } from '@/components/ui/textarea'
import { 
  Brain, 
  TrendUp, 
  Clock, 
  ChatCircle, 
  Star, 
  Download,
  Sparkle,
  CheckCircle,
  Warning
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useKV } from '@github/spark/hooks'

interface FeedbackCriteria {
  communication: number
  confidence: number
  clarity: number
  engagement: number
  preparedness: number
}

interface InterviewAnalysis {
  id: string
  sessionId: string
  timestamp: number
  duration: number
  transcript: string
  scores: FeedbackCriteria
  overallScore: number
  strengths: string[]
  improvements: string[]
  keyMoments: Array<{
    time: number
    type: 'positive' | 'negative' | 'neutral'
    description: string
  }>
  aiSummary: string
  recommendations: string[]
}

interface InterviewFeedbackProps {
  sessionId: string
  sessionType: 'mock' | 'interview' | 'meeting'
  isHost: boolean
  transcript?: string
  duration: number
  onAnalysisComplete?: (analysis: InterviewAnalysis) => void
}

export function InterviewFeedback({ 
  sessionId, 
  sessionType, 
  isHost, 
  transcript = '', 
  duration,
  onAnalysisComplete 
}: InterviewFeedbackProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState<InterviewAnalysis | null>(null)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [savedAnalyses, setSavedAnalyses] = useKV<InterviewAnalysis[]>(`feedback-${sessionId}`, [])
  const [customNotes, setCustomNotes] = useState('')

  const generateAnalysis = async () => {
    if (!transcript.trim()) {
      toast.error('No transcript available for analysis')
      return
    }

    setIsAnalyzing(true)
    setAnalysisProgress(0)

    try {
      // Simulate analysis progress
      const progressInterval = setInterval(() => {
        setAnalysisProgress(prev => Math.min(prev + 10, 90))
      }, 200)

      // Use AI to analyze the interview transcript
      const promptText = `
        Analyze this interview transcript and provide comprehensive feedback:

        Session Type: ${sessionType}
        Duration: ${Math.floor(duration / 60)} minutes
        Transcript: ${transcript}

        Please analyze and return a JSON object with the following structure:
        {
          "scores": {
            "communication": number (1-10),
            "confidence": number (1-10),
            "clarity": number (1-10),
            "engagement": number (1-10),
            "preparedness": number (1-10)
          },
          "strengths": ["strength 1", "strength 2", "strength 3"],
          "improvements": ["improvement 1", "improvement 2", "improvement 3"],
          "keyMoments": [
            {
              "time": estimated_time_in_seconds,
              "type": "positive|negative|neutral",
              "description": "description of what happened"
            }
          ],
          "aiSummary": "comprehensive summary of performance",
          "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"]
        }

        Focus on:
        - Communication effectiveness and clarity
        - Confidence and presence
        - Engagement level and active listening
        - Evidence of preparation and knowledge
        - Areas for improvement with actionable advice
        - Specific moments that stood out (positive or negative)
        - Overall professional presence

        Be constructive, specific, and actionable in your feedback.
      `

      const aiResponse = await window.spark.llm(promptText, 'gpt-4o', true)
      const analysisData = JSON.parse(aiResponse)

      clearInterval(progressInterval)
      setAnalysisProgress(100)

      // Calculate overall score
      const scores = analysisData.scores
      const overallScore = (
        scores.communication + 
        scores.confidence + 
        scores.clarity + 
        scores.engagement + 
        scores.preparedness
      ) / 5

      const newAnalysis: InterviewAnalysis = {
        id: `analysis-${Date.now()}`,
        sessionId,
        timestamp: Date.now(),
        duration,
        transcript,
        scores: analysisData.scores,
        overallScore: Math.round(overallScore * 10) / 10,
        strengths: analysisData.strengths,
        improvements: analysisData.improvements,
        keyMoments: analysisData.keyMoments,
        aiSummary: analysisData.aiSummary,
        recommendations: analysisData.recommendations
      }

      setAnalysis(newAnalysis)
      setSavedAnalyses(prev => [...(prev || []), newAnalysis])
      
      if (onAnalysisComplete) {
        onAnalysisComplete(newAnalysis)
      }

      toast.success('Interview analysis completed!')

    } catch (error) {
      console.error('Analysis failed:', error)
      toast.error('Failed to analyze interview. Please try again.')
      setAnalysisProgress(0)
    } finally {
      setIsAnalyzing(false)
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-400'
    if (score >= 6) return 'text-yellow-400'
    return 'text-red-400'
  }

  const getScoreBadgeVariant = (score: number) => {
    if (score >= 8) return 'default'
    if (score >= 6) return 'secondary'
    return 'destructive'
  }

  const downloadAnalysis = () => {
    if (!analysis) return

    const reportData = {
      session: {
        id: sessionId,
        type: sessionType,
        duration: `${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}`,
        date: new Date(analysis.timestamp).toLocaleString()
      },
      overallScore: analysis.overallScore,
      scores: analysis.scores,
      summary: analysis.aiSummary,
      strengths: analysis.strengths,
      improvements: analysis.improvements,
      recommendations: analysis.recommendations,
      keyMoments: analysis.keyMoments,
      customNotes: customNotes,
      transcript: analysis.transcript
    }

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `interview-analysis-${sessionId}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    
    toast.success('Analysis report downloaded!')
  }

  const shouldShowAnalysis = sessionType === 'mock' || (sessionType === 'interview' && isHost)

  if (!shouldShowAnalysis) {
    return null
  }

  return (
    <div className="space-y-6">
      {/* Analysis Trigger */}
      {!analysis && !isAnalyzing && (
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Brain className="w-5 h-5" />
              AI Interview Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center py-6">
              <Sparkle className="w-12 h-12 text-accent mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-white mb-2">
                Ready for AI-Powered Feedback?
              </h3>
              <p className="text-white/70 mb-6">
                Get detailed analysis of communication skills, confidence, and overall performance
              </p>
              
              {transcript.trim() ? (
                <Button
                  onClick={generateAnalysis}
                  className="bg-gradient-to-r from-primary to-accent text-white gap-2"
                >
                  <Brain className="w-4 h-4" />
                  Analyze Interview Performance
                </Button>
              ) : (
                <Alert>
                  <Warning className="h-4 w-4" />
                  <AlertDescription className="text-white/80">
                    No transcript available. Make sure the session was recorded with audio.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analysis in Progress */}
      {isAnalyzing && (
        <Card className="glass-card">
          <CardContent className="p-6">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-white mb-2">
                Analyzing Your Performance...
              </h3>
              <p className="text-white/70 mb-4">
                Our AI is reviewing your interview for insights
              </p>
              <Progress value={analysisProgress} className="max-w-sm mx-auto" />
              <p className="text-sm text-white/60 mt-2">{analysisProgress}% complete</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analysis Results */}
      {analysis && (
        <div className="space-y-6">
          {/* Overall Score */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5" />
                  Overall Performance
                </div>
                <Badge 
                  variant={getScoreBadgeVariant(analysis.overallScore)}
                  className="text-lg px-3 py-1"
                >
                  {analysis.overallScore}/10
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
                {Object.entries(analysis.scores).map(([category, score]) => (
                  <div key={category} className="text-center">
                    <div className="text-2xl font-bold text-white mb-1">
                      {score}/10
                    </div>
                    <div className="text-sm text-white/70 capitalize">
                      {category}
                    </div>
                    <Progress value={score * 10} className="mt-2 h-2" />
                  </div>
                ))}
              </div>
              
              <div className="bg-white/5 rounded-lg p-4">
                <h4 className="font-medium text-white mb-2">AI Summary</h4>
                <p className="text-white/80 text-sm leading-relaxed">
                  {analysis.aiSummary}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Strengths and Improvements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-400">
                  <CheckCircle className="w-5 h-5" />
                  Key Strengths
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {analysis.strengths.map((strength, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                      <span className="text-white/90 text-sm">{strength}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-yellow-400">
                  <TrendUp className="w-5 h-5" />
                  Areas for Improvement
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {analysis.improvements.map((improvement, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <TrendUp className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                      <span className="text-white/90 text-sm">{improvement}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Key Moments */}
          {analysis.keyMoments.length > 0 && (
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white">
                  <Clock className="w-5 h-5" />
                  Key Moments Timeline
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysis.keyMoments.map((moment, index) => (
                    <div key={index} className="flex items-start gap-3 p-3 bg-white/5 rounded-lg">
                      <Badge variant="outline" className="mt-0.5 bg-white/5">
                        {Math.floor(moment.time / 60)}:{(moment.time % 60).toString().padStart(2, '0')}
                      </Badge>
                      <div className="flex-1">
                        <div className={`w-2 h-2 rounded-full inline-block mr-2 ${
                          moment.type === 'positive' ? 'bg-green-400' :
                          moment.type === 'negative' ? 'bg-red-400' : 'bg-gray-400'
                        }`} />
                        <span className="text-white/90 text-sm">{moment.description}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recommendations */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <Sparkle className="w-5 h-5" />
                AI Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {analysis.recommendations.map((rec, index) => (
                  <div key={index} className="p-3 bg-white/5 rounded-lg">
                    <div className="flex items-start gap-2">
                      <span className="text-accent font-semibold text-sm">
                        {index + 1}.
                      </span>
                      <span className="text-white/90 text-sm">{rec}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Custom Notes and Export */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <ChatCircle className="w-5 h-5" />
                Personal Notes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Add your own reflections and notes about the interview..."
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className="bg-white/5 border-white/20 text-white placeholder:text-white/50"
                rows={4}
              />
              
              <div className="flex justify-end">
                <Button
                  onClick={downloadAnalysis}
                  className="gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20"
                >
                  <Download className="w-4 h-4" />
                  Download Full Report
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}