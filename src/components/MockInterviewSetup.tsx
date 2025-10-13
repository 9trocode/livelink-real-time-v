import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { 
  Brain, 
  Clock, 
  User, 
  FileText, 
  Sparkle,
  ChartBar,
  Code,
  Briefcase,
  GraduationCap,
  Lightbulb
} from '@phosphor-icons/react'
import { toast } from 'sonner'

export interface MockInterviewConfig {
  role: string
  company?: string
  level: 'entry' | 'mid' | 'senior' | 'executive'
  duration: number // minutes
  focusAreas: string[]
  customInstructions?: string
  questionCount: number
  difficulty: 'easy' | 'medium' | 'hard'
  interviewType: 'technical' | 'behavioral' | 'mixed'
}

export interface InterviewQuestion {
  id: string
  question: string
  type: 'technical' | 'behavioral' | 'situational'
  difficulty: 'easy' | 'medium' | 'hard'
  followUpHints: string[]
  evaluationCriteria: string[]
  timeLimit?: number
}

interface MockInterviewSetupProps {
  onConfigComplete: (config: MockInterviewConfig, questions: InterviewQuestion[]) => void
  onCancel: () => void
  isGenerating?: boolean
}

const ROLE_PRESETS = [
  { value: 'software-engineer', label: 'Software Engineer', icon: Code },
  { value: 'product-manager', label: 'Product Manager', icon: ChartBar },
  { value: 'data-scientist', label: 'Data Scientist', icon: Brain },
  { value: 'ux-designer', label: 'UX Designer', icon: Lightbulb },
  { value: 'business-analyst', label: 'Business Analyst', icon: Briefcase },
  { value: 'marketing-manager', label: 'Marketing Manager', icon: Briefcase },
  { value: 'custom', label: 'Custom Role', icon: User }
]

const FOCUS_AREAS = {
  'software-engineer': ['Algorithms', 'System Design', 'Coding', 'Problem Solving', 'Architecture'],
  'product-manager': ['Strategy', 'Analytics', 'User Research', 'Stakeholder Management', 'Roadmapping'],
  'data-scientist': ['Statistics', 'Machine Learning', 'Python/R', 'SQL', 'Data Visualization'],
  'ux-designer': ['Design Process', 'User Research', 'Prototyping', 'Usability', 'Design Systems'],
  'business-analyst': ['Requirements', 'Process Analysis', 'Documentation', 'Stakeholders', 'Data Analysis'],
  'marketing-manager': ['Strategy', 'Campaign Management', 'Analytics', 'Brand Management', 'Digital Marketing'],
  'custom': []
}

export function MockInterviewSetup({ onConfigComplete, onCancel, isGenerating }: MockInterviewSetupProps) {
  const [config, setConfig] = useState<MockInterviewConfig>({
    role: '',
    level: 'mid',
    duration: 30,
    focusAreas: [],
    questionCount: 8,
    difficulty: 'medium',
    interviewType: 'mixed'
  })
  const [customRole, setCustomRole] = useState('')
  const [selectedPreset, setSelectedPreset] = useState('')
  const [availableFocusAreas, setAvailableFocusAreas] = useState<string[]>([])

  useEffect(() => {
    if (selectedPreset && selectedPreset !== 'custom') {
      setAvailableFocusAreas(FOCUS_AREAS[selectedPreset as keyof typeof FOCUS_AREAS] || [])
      setConfig(prev => ({
        ...prev,
        role: ROLE_PRESETS.find(p => p.value === selectedPreset)?.label || selectedPreset,
        focusAreas: []
      }))
    } else if (selectedPreset === 'custom') {
      setAvailableFocusAreas([])
      setConfig(prev => ({ ...prev, role: customRole, focusAreas: [] }))
    }
  }, [selectedPreset, customRole])

  const handleFocusAreaToggle = (area: string) => {
    setConfig(prev => ({
      ...prev,
      focusAreas: prev.focusAreas.includes(area)
        ? prev.focusAreas.filter(a => a !== area)
        : [...prev.focusAreas, area]
    }))
  }

  const generateQuestions = async () => {
    if (!config.role) {
      toast.error('Please select a role')
      return
    }

    try {
      // Create AI prompt for generating interview questions
      const focusAreasText = config.focusAreas.length > 0 
        ? `Focus specifically on: ${config.focusAreas.join(', ')}.` 
        : ''

      const promptText = `Generate ${config.questionCount} interview questions for a ${config.level}-level ${config.role} position. 
      
      Interview details:
      - Type: ${config.interviewType}
      - Difficulty: ${config.difficulty}
      - Duration: ${config.duration} minutes
      ${focusAreasText}
      ${config.company ? `Company context: ${config.company}` : ''}
      ${config.customInstructions ? `Additional instructions: ${config.customInstructions}` : ''}
      
      For each question, provide:
      1. The main question
      2. Type (technical/behavioral/situational)
      3. Difficulty level
      4. 2-3 follow-up hints if the candidate struggles
      5. Key evaluation criteria (what to look for in a good answer)
      6. Suggested time limit in minutes
      
      Make sure questions are realistic, relevant for the role level, and cover different aspects of the job. 
      Include a good mix of technical and behavioral questions unless specified otherwise.
      
      Return the result as a valid JSON object with a single property called "questions" that contains the question list. 
      Each question should have this format:
      {
        "id": "unique_id",
        "question": "the main question",
        "type": "technical|behavioral|situational", 
        "difficulty": "easy|medium|hard",
        "followUpHints": ["hint1", "hint2", "hint3"],
        "evaluationCriteria": ["criteria1", "criteria2", "criteria3"],
        "timeLimit": number_in_minutes
      }`

      const prompt = window.spark.llmPrompt([promptText], ...[])

      const result = await window.spark.llm(prompt, "gpt-4o", true)
      const questionsData = JSON.parse(result)
      
      if (!questionsData.questions || !Array.isArray(questionsData.questions)) {
        throw new Error('Invalid response format')
      }

      const questions: InterviewQuestion[] = questionsData.questions.map((q: any, index: number) => ({
        id: q.id || `q_${index + 1}`,
        question: q.question,
        type: q.type || 'behavioral',
        difficulty: q.difficulty || config.difficulty,
        followUpHints: q.followUpHints || [],
        evaluationCriteria: q.evaluationCriteria || [],
        timeLimit: q.timeLimit || Math.floor(config.duration / config.questionCount)
      }))

      toast.success(`Generated ${questions.length} interview questions`)
      onConfigComplete(config, questions)

    } catch (error) {
      console.error('Failed to generate questions:', error)
      toast.error('Failed to generate questions. Please try again.')
    }
  }

  const isConfigValid = config.role && (selectedPreset !== 'custom' || customRole.trim())

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">AI-Powered Mock Interview</h2>
        <p className="text-muted-foreground">
          Configure your interview scenario and we'll generate personalized questions
        </p>
      </div>

      {/* Role Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Interview Role
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {ROLE_PRESETS.map((preset) => {
              const Icon = preset.icon
              return (
                <Button
                  key={preset.value}
                  variant={selectedPreset === preset.value ? 'default' : 'outline'}
                  className="h-auto p-3 flex flex-col gap-2"
                  onClick={() => setSelectedPreset(preset.value)}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-xs text-center">{preset.label}</span>
                </Button>
              )
            })}
          </div>

          {selectedPreset === 'custom' && (
            <div className="space-y-2">
              <Label htmlFor="custom-role">Custom Role Title</Label>
              <Textarea
                id="custom-role"
                placeholder="e.g., Senior Full Stack Developer, Marketing Director, etc."
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                className="resize-none"
                rows={2}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Interview Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Interview Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="level">Experience Level</Label>
              <Select value={config.level} onValueChange={(value: any) => setConfig(prev => ({ ...prev, level: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="entry">Entry Level (0-2 years)</SelectItem>
                  <SelectItem value="mid">Mid Level (3-7 years)</SelectItem>
                  <SelectItem value="senior">Senior Level (8+ years)</SelectItem>
                  <SelectItem value="executive">Executive Level</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes)</Label>
              <Select value={config.duration.toString()} onValueChange={(value) => setConfig(prev => ({ ...prev, duration: parseInt(value) }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">Interview Type</Label>
              <Select value={config.interviewType} onValueChange={(value: any) => setConfig(prev => ({ ...prev, interviewType: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="technical">Technical Only</SelectItem>
                  <SelectItem value="behavioral">Behavioral Only</SelectItem>
                  <SelectItem value="mixed">Mixed (Recommended)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="difficulty">Difficulty</Label>
              <Select value={config.difficulty} onValueChange={(value: any) => setConfig(prev => ({ ...prev, difficulty: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="questions">Question Count</Label>
              <Select value={config.questionCount.toString()} onValueChange={(value) => setConfig(prev => ({ ...prev, questionCount: parseInt(value) }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 questions</SelectItem>
                  <SelectItem value="8">8 questions</SelectItem>
                  <SelectItem value="10">10 questions</SelectItem>
                  <SelectItem value="12">12 questions</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Focus Areas */}
      {availableFocusAreas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="w-5 h-5" />
              Focus Areas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Select specific areas to focus on (optional):
            </p>
            <div className="flex flex-wrap gap-2">
              {availableFocusAreas.map((area) => (
                <Badge
                  key={area}
                  variant={config.focusAreas.includes(area) ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => handleFocusAreaToggle(area)}
                >
                  {area}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Optional Fields */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5" />
            Additional Context (Optional)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="company">Company/Industry</Label>
            <Textarea
              id="company"
              placeholder="e.g., Tech startup, Fortune 500, Healthcare, etc."
              value={config.company || ''}
              onChange={(e) => setConfig(prev => ({ ...prev, company: e.target.value }))}
              className="resize-none"
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="instructions">Custom Instructions</Label>
            <Textarea
              id="instructions"
              placeholder="Any specific topics or scenarios you'd like to include in the interview..."
              value={config.customInstructions || ''}
              onChange={(e) => setConfig(prev => ({ ...prev, customInstructions: e.target.value }))}
              className="resize-none"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex gap-3 justify-end">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button 
          onClick={generateQuestions} 
          disabled={!isConfigValid || isGenerating}
          className="gap-2"
        >
          {isGenerating ? (
            <>
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Generating Questions...
            </>
          ) : (
            <>
              <Sparkle className="w-4 h-4" />
              Generate Interview Questions
            </>
          )}
        </Button>
      </div>
    </div>
  )
}