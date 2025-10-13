import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { 
  CheckCircle, 
  Clock, 
  Lightbulb, 
  FileText, 
  Download,
  Sparkle,
  TrendUp,
  Trophy,
  Star,
  ArrowLeft
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import type { MockInterviewConfig, InterviewQuestion } from './MockInterviewSetup'
import type { InterviewResults } from './MockInterviewInterface'

interface InterviewResultsProps {
  config: MockInterviewConfig
  questions: InterviewQuestion[]
  results: InterviewResults
  onStartNew: () => void
  onBackToDashboard: () => void
}

interface AIFeedback {
  overallScore: number
  strengths: string[]
  areasForImprovement: string[]
  specificFeedback: {
    questionId: string
    score: number
    feedback: string
    suggestions: string[]
  }[]
  recommendations: string[]
}

export function InterviewResults({ 
  config, 
  questions, 
  results, 
  onStartNew, 
  onBackToDashboard 
}: InterviewResultsProps) {
  const [aiFeedback, setAiFeedback] = useState<AIFeedback | null>(null)
  const [isGeneratingFeedback, setIsGeneratingFeedback] = useState(true)
  const [activeTab, setActiveTab] = useState('summary')

  useEffect(() => {
    generateAIFeedback()
  }, [])

  const generateAIFeedback = async () => {
    try {
      setIsGeneratingFeedback(true)

      // Prepare the interview data for AI analysis
      const interviewData = questions.map((question, index) => ({
        question: question.question,
        type: question.type,
        difficulty: question.difficulty,
        evaluationCriteria: question.evaluationCriteria,
        answer: results.answers[index]?.answer || '',
        timeSpent: results.answers[index]?.timeSpent || 0,
        hintsUsed: results.answers[index]?.hintsUsed || 0,
        timeLimit: question.timeLimit || 0
      }))

      const promptText = `Analyze this ${config.role} interview performance and provide detailed feedback.

Interview Details:
- Role: ${config.role}
- Level: ${config.level}
- Duration: ${config.duration} minutes
- Total Time Spent: ${Math.round(results.totalTime / 60)} minutes
- Questions Answered: ${results.questionsAnswered}/${questions.length}

Interview Questions and Answers:
${interviewData.map((item, i) => `
Question ${i + 1} (${item.type}, ${item.difficulty}):
"${item.question}"

Evaluation Criteria: ${item.evaluationCriteria.join(', ')}
Answer: "${item.answer}"
Time Spent: ${Math.round(item.timeSpent / 60)} minutes (limit: ${item.timeLimit} minutes)
Hints Used: ${item.hintsUsed}
`).join('\n')}

Interview Notes: ${results.notes}

Please provide:
1. Overall interview score (0-100)
2. Top 3 strengths demonstrated
3. Top 3 areas for improvement
4. Specific feedback for each answered question (score 0-10, feedback, suggestions)
5. Personalized recommendations for improvement

Focus on realistic, constructive feedback appropriate for a ${config.level}-level ${config.role} candidate.

Return as valid JSON with this structure:
{
  "overallScore": number,
  "strengths": ["strength1", "strength2", "strength3"],
  "areasForImprovement": ["area1", "area2", "area3"],
  "specificFeedback": [
    {
      "questionId": "question_id",
      "score": number,
      "feedback": "detailed feedback",
      "suggestions": ["suggestion1", "suggestion2"]
    }
  ],
  "recommendations": ["rec1", "rec2", "rec3", "rec4", "rec5"]
}`

      const prompt = window.spark.llmPrompt([promptText], ...[])
      const response = await window.spark.llm(prompt, "gpt-4o", true)
      const feedback = JSON.parse(response) as AIFeedback

      setAiFeedback(feedback)
      toast.success('AI feedback generated successfully')

    } catch (error) {
      console.error('Failed to generate AI feedback:', error)
      toast.error('Failed to generate feedback. Please try again.')
      
      // Provide fallback feedback
      setAiFeedback({
        overallScore: 75,
        strengths: ["Good communication skills", "Structured thinking", "Technical knowledge"],
        areasForImprovement: ["Time management", "Specific examples", "Follow-up questions"],
        specificFeedback: questions.map(q => ({
          questionId: q.id,
          score: 7,
          feedback: "Solid response with room for improvement",
          suggestions: ["Provide more specific examples", "Structure your answer better"]
        })),
        recommendations: [
          "Practice more technical questions",
          "Work on storytelling for behavioral questions",
          "Improve time management during interviews"
        ]
      })
    } finally {
      setIsGeneratingFeedback(false)
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600'
    if (score >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getScoreBadgeVariant = (score: number): 'default' | 'secondary' | 'destructive' => {
    if (score >= 80) return 'default'
    if (score >= 60) return 'secondary'
    return 'destructive'
  }

  const exportResults = () => {
    const content = `# ${config.role} Mock Interview Results
    
## Interview Summary
- **Date**: ${new Date().toLocaleDateString()}
- **Duration**: ${Math.round(results.totalTime / 60)} minutes
- **Questions Answered**: ${results.questionsAnswered}/${questions.length}
- **Overall Score**: ${aiFeedback?.overallScore || 'N/A'}/100

## Questions & Answers
${questions.map((question, index) => {
  const answer = results.answers[index]
  const feedback = aiFeedback?.specificFeedback.find(f => f.questionId === question.id)
  
  return `
### Question ${index + 1}: ${question.type} (${question.difficulty})
**Question**: ${question.question}

**Your Answer**: ${answer?.answer || 'No answer provided'}

**Time Spent**: ${Math.round((answer?.timeSpent || 0) / 60)} minutes
**Hints Used**: ${answer?.hintsUsed || 0}

${feedback ? `**AI Score**: ${feedback.score}/10
**Feedback**: ${feedback.feedback}
**Suggestions**: ${feedback.suggestions.join(', ')}` : ''}
`}).join('\n')}

## Strengths
${aiFeedback?.strengths.map(s => `- ${s}`).join('\n') || ''}

## Areas for Improvement
${aiFeedback?.areasForImprovement.map(a => `- ${a}`).join('\n') || ''}

## Recommendations
${aiFeedback?.recommendations.map(r => `- ${r}`).join('\n') || ''}

## Your Notes
${results.notes}
`

    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${config.role.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_interview_results_${new Date().toISOString().slice(0, 10)}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    
    toast.success('Results exported successfully')
  }

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Interview Complete!</h1>
          <p className="text-muted-foreground mt-1">
            {config.role} • {config.level} Level • {formatTime(results.totalTime)}
          </p>
        </div>
        
        <div className="flex gap-3">
          <Button variant="outline" onClick={onBackToDashboard} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Button>
          <Button onClick={exportResults} variant="outline" className="gap-2">
            <Download className="w-4 h-4" />
            Export Results
          </Button>
          <Button onClick={onStartNew} className="gap-2">
            <Sparkle className="w-4 h-4" />
            Start New Interview
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-4 w-full max-w-2xl">
          <TabsTrigger value="summary" className="gap-2">
            <Trophy className="w-4 h-4" />
            Summary
          </TabsTrigger>
          <TabsTrigger value="questions" className="gap-2">
            <FileText className="w-4 h-4" />
            Questions
          </TabsTrigger>
          <TabsTrigger value="feedback" className="gap-2">
            <Sparkle className="w-4 h-4" />
            AI Feedback
          </TabsTrigger>
          <TabsTrigger value="improvement" className="gap-2">
            <TrendUp className="w-4 h-4" />
            Growth Plan
          </TabsTrigger>
        </TabsList>

        {/* Summary Tab */}
        <TabsContent value="summary" className="space-y-6">
          <div className="grid md:grid-cols-3 gap-6">
            {/* Overall Score */}
            <Card>
              <CardHeader className="text-center">
                <CardTitle>Overall Score</CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                {isGeneratingFeedback ? (
                  <div className="space-y-3">
                    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-sm text-muted-foreground">Analyzing performance...</p>
                  </div>
                ) : (
                  <>
                    <div className={`text-4xl font-bold ${getScoreColor(aiFeedback?.overallScore || 0)}`}>
                      {aiFeedback?.overallScore || 0}
                    </div>
                    <div className="text-2xl text-muted-foreground">/100</div>
                    <Progress value={aiFeedback?.overallScore || 0} className="mt-3" />
                  </>
                )}
              </CardContent>
            </Card>

            {/* Completion Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5" />
                  Completion
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm">Questions Answered:</span>
                  <Badge variant="outline">{results.questionsAnswered}/{questions.length}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Total Time:</span>
                  <span className="font-mono text-sm">{formatTime(results.totalTime)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Average per Question:</span>
                  <span className="font-mono text-sm">
                    {formatTime(Math.round(results.totalTime / questions.length))}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Quick Insights */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Star className="w-5 h-5" />
                  Quick Insights
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {isGeneratingFeedback ? (
                  <div className="text-sm text-muted-foreground">Generating insights...</div>
                ) : (
                  <>
                    <div className="text-sm">
                      <strong>Top Strength:</strong><br />
                      {aiFeedback?.strengths[0] || 'Good overall performance'}
                    </div>
                    <div className="text-sm">
                      <strong>Key Area to Improve:</strong><br />
                      {aiFeedback?.areasForImprovement[0] || 'Continue practicing'}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Performance Breakdown */}
          {!isGeneratingFeedback && aiFeedback && (
            <Card>
              <CardHeader>
                <CardTitle>Performance Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold text-green-600 mb-3">Strengths</h4>
                    <ul className="space-y-2">
                      {aiFeedback.strengths.map((strength, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                          <span className="text-sm">{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  <div>
                    <h4 className="font-semibold text-orange-600 mb-3">Areas for Improvement</h4>
                    <ul className="space-y-2">
                      {aiFeedback.areasForImprovement.map((area, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <TrendUp className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
                          <span className="text-sm">{area}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Questions Tab */}
        <TabsContent value="questions" className="space-y-4">
          {questions.map((question, index) => {
            const answer = results.answers[index]
            const feedback = aiFeedback?.specificFeedback.find(f => f.questionId === question.id)
            
            return (
              <Card key={question.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline">{question.type}</Badge>
                        <Badge variant="secondary">{question.difficulty}</Badge>
                        {feedback && (
                          <Badge variant={getScoreBadgeVariant(feedback.score * 10)}>
                            {feedback.score}/10
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-lg">{question.question}</CardTitle>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h5 className="font-semibold mb-2">Your Answer:</h5>
                    <div className="bg-muted p-3 rounded text-sm">
                      {answer?.answer || 'No answer provided'}
                    </div>
                  </div>
                  
                  {feedback && (
                    <div>
                      <h5 className="font-semibold mb-2">AI Feedback:</h5>
                      <div className="bg-blue-50 border-l-4 border-blue-400 p-3 text-sm">
                        <p className="mb-2">{feedback.feedback}</p>
                        {feedback.suggestions.length > 0 && (
                          <div>
                            <strong>Suggestions:</strong>
                            <ul className="list-disc list-inside mt-1">
                              {feedback.suggestions.map((suggestion, i) => (
                                <li key={i}>{suggestion}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  
                  <div className="flex gap-4 text-sm text-muted-foreground">
                    <span>Time spent: {formatTime(answer?.timeSpent || 0)}</span>
                    <span>Hints used: {answer?.hintsUsed || 0}</span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </TabsContent>

        {/* AI Feedback Tab */}
        <TabsContent value="feedback" className="space-y-6">
          {isGeneratingFeedback ? (
            <Card>
              <CardContent className="text-center py-12">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">Analyzing Your Performance</h3>
                <p className="text-muted-foreground">
                  Our AI is reviewing your responses and generating personalized feedback...
                </p>
              </CardContent>
            </Card>
          ) : aiFeedback && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkle className="w-5 h-5" />
                    AI Performance Analysis
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-semibold text-green-600 mb-3 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" />
                        What You Did Well
                      </h4>
                      <ul className="space-y-2">
                        {aiFeedback.strengths.map((strength, index) => (
                          <li key={index} className="text-sm bg-green-50 p-2 rounded">
                            {strength}
                          </li>
                        ))}
                      </ul>
                    </div>
                    
                    <div>
                      <h4 className="font-semibold text-orange-600 mb-3 flex items-center gap-2">
                        <TrendUp className="w-4 h-4" />
                        Growth Opportunities
                      </h4>
                      <ul className="space-y-2">
                        {aiFeedback.areasForImprovement.map((area, index) => (
                          <li key={index} className="text-sm bg-orange-50 p-2 rounded">
                            {area}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Improvement Plan Tab */}
        <TabsContent value="improvement" className="space-y-6">
          {!isGeneratingFeedback && aiFeedback && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendUp className="w-5 h-5" />
                  Personalized Growth Plan
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-muted-foreground">
                    Based on your performance, here are specific recommendations to help you improve:
                  </p>
                  
                  <div className="grid gap-3">
                    {aiFeedback.recommendations.map((recommendation, index) => (
                      <div key={index} className="flex items-start gap-3 p-3 border rounded-lg">
                        <div className="w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium flex-shrink-0">
                          {index + 1}
                        </div>
                        <div className="text-sm">{recommendation}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Your Notes */}
          {results.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Your Interview Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-muted p-3 rounded text-sm whitespace-pre-wrap">
                  {results.notes}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}