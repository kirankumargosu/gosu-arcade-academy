import axios from 'axios'
import type {
  Progress, ReadingSession, ReadingResult,
  WritingSession, DraftResult,
  MathsSession, MathsResult,
  WeeklyTheme, DailyStatus, BossStatus, StudentProfile, Subject
} from '../types'

// Use global axios — token is set on axios.defaults.headers by AuthContext
// This avoids the axios.create() instance not inheriting default headers

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

const BASE = '/api'

// Progress
export const getProgress = () =>
  axios.get<Progress>(`${BASE}/progress/`, { headers: authHeaders() }).then(r => r.data)
export const getHistory = () =>
  axios.get(`${BASE}/progress/history`, { headers: authHeaders() }).then(r => r.data)
export const getStudentProfile = () =>
  axios.get<StudentProfile>(`${BASE}/auth/me`, { headers: authHeaders() }).then(r => r.data)
export const getAllowedSubjects = () =>
  axios.get<{ subjects: Subject[] }>(`${BASE}/auth/subjects`, { headers: authHeaders() }).then(r => r.data.subjects)

// Weekly
export const getEnglishTheme = () =>
  axios.get<WeeklyTheme>(`${BASE}/weekly/english`).then(r => r.data)
export const getMathsTheme = () =>
  axios.get(`${BASE}/weekly/maths`).then(r => r.data)
export const getMathsSyllabus = () =>
  axios.get<{ syllabus: Record<string, string[]>; topics: string[]; school_year: number; curriculum_stage: string }>(`${BASE}/maths/syllabus`, { headers: authHeaders() }).then(r => r.data)

// Reading
export const startReading = (week_theme: string) =>
  axios.post<ReadingSession>(`${BASE}/reading/start`, { week_theme }, { headers: authHeaders() }).then(r => r.data)
export const submitReading = (session_id: number, answers: Record<string, string>) =>
  axios.post<ReadingResult>(`${BASE}/reading/submit`, { session_id, answers }, { headers: authHeaders() }).then(r => r.data)

// Writing
export const startWriting = (week_theme: string) =>
  axios.post<WritingSession>(`${BASE}/writing/start`, { week_theme }, { headers: authHeaders() }).then(r => r.data)
export const submitDraft = (session_id: number, draft: string, draft_num: number) =>
  axios.post<DraftResult>(`${BASE}/writing/draft`, { session_id, draft, draft_num }, { headers: authHeaders() }).then(r => r.data)

// Maths
export const getDailyStatus = () =>
  axios.get<DailyStatus>(`${BASE}/maths/daily/status`, { headers: authHeaders() }).then(r => r.data)
export const getBossStatus = () =>
  axios.get<BossStatus>(`${BASE}/maths/boss/status`, { headers: authHeaders() }).then(r => r.data)
export const startMaths = (session_type: string, topic: string, difficulty = 'mixed', subtopic = '') =>
  axios.post<MathsSession>(`${BASE}/maths/start`, { session_type, topic, difficulty, subtopic }, { headers: authHeaders() }).then(r => r.data)
export const submitMaths = (session_id: number, answers: Record<string, string>) =>
  axios.post<MathsResult>(`${BASE}/maths/submit`, { session_id, answers }, { headers: authHeaders() }).then(r => r.data)