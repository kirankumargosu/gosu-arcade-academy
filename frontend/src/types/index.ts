export interface Progress {
  xp: number
  level: number
  level_title: string
  streak: number
  coins: number
  last_date: string | null
  badges: string[]
  xp_in_level: number
  xp_needed: number
  all_badges: BadgeDef[]
  streak_status: 'today' | 'yesterday' | 'at_risk' | 'lost' | 'new'
}

export interface StudentProfile {
  id: number
  username: string
  role: 'admin' | 'user' | 'parent' | 'guest'
  school_year: number
  created_at: string
  last_login: string | null
}

export type Subject = 'english' | 'maths' | 'science'

export interface BadgeDef {
  id: string
  icon: string
  subject: string
  label: string
  desc: string
}

export interface ReadingSession {
  session_id: number
  passage: string
  questions: { id: string; question: string }[]
}

export interface ReadingResult {
  score: number
  results: { id: string; correct: boolean; praise: string; explanation: string }[]
  questions: { id: string; question: string }[]
  xp_earned: number
  coins_earned: number
  progress: ProgressUpdate
}

export interface WritingSession {
  session_id: number
  prompt: string
}

export interface DraftResult {
  feedback: string
  positives: string[]
  suggestions: string[]
  rating: number | null
  is_final: boolean
  xp_earned?: number
  coins_earned?: number
  progress?: ProgressUpdate
}

export interface MathsSession {
  session_id: number
  questions: MathsQuestion[]
  total: number
  session_type: string
  topic: string
}

export interface MathsQuestion {
  id: string
  question: string
  options: string[]
}

export interface MathsResult {
  score: number
  total: number
  percentage: number
  results: MathsResultItem[]
  xp_earned: number
  coins_earned: number
  progress: ProgressUpdate
}

export interface MathsResultItem {
  id: string
  question: string
  your_answer: string
  correct: boolean
  correct_answer: string
  explanation: string
}

export interface ProgressUpdate {
  xp: number
  level: number
  level_title: string
  streak: number
  coins: number
  badges: string[]
  new_badges: string[]
  xp_gained: number
  coins_gained: number
  streak_recovered?: boolean
}

export interface WeeklyTheme {
  theme: string
  week: number
}

export interface DailyStatus {
  completed_today: boolean
  session: { id: number; score: number; total: number; xp_earned: number } | null
}

export interface BossStatus {
  completed_this_week: boolean
  session: { id: number; score: number; total: number; xp_earned: number } | null
}