import { useState } from 'react'
import axios from 'axios'
import { useProgress } from '../../hooks/useProgress'
import Spinner from '../shared/Spinner'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

interface Section {
  title:        string
  explanation:  string
  fun_fact:     string
  image_search: string
}

interface Question { id: string; question: string }

interface LessonContent {
  subtopic:     string
  introduction: string
  sections:     Section[]
  summary:      string
  test_hint:    string
  questions:    Question[]
}

interface LessonData {
  lesson_id: number
  topic:     string
  part:      string
  subject:   string
  subtopic:  string
  content:   LessonContent
}

interface Props {
  color:   string
  emoji:   string
  onBack:  () => void
  onDone:  () => void
}

type Phase = 'loading' | 'reading' | 'questions' | 'submitting' | 'results'

export default function ScienceLesson({ color, emoji, onBack, onDone }: Props) {
  const { showReward } = useProgress()
  const [phase,    setPhase]    = useState<Phase>('loading')
  const [lesson,   setLesson]   = useState<LessonData | null>(null)
  const [answers,  setAnswers]  = useState<Record<string, string>>({})
  const [results,  setResults]  = useState<any>(null)
  const [error,    setError]    = useState('')
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({})

  // Start lesson on mount
  useState(() => {
    axios.post('/api/science/lesson/start', {}, { headers: authHeaders() })
      .then(r => { setLesson(r.data); setPhase('reading') })
      .catch(e => {
        setError(e?.response?.data?.detail || 'Could not load lesson. Please try again.')
        setPhase('reading')
      })
  })

  async function submitAnswers() {
    if (!lesson) return
    setPhase('submitting')
    try {
      const res = await axios.post('/api/science/lesson/submit',
        { lesson_id: lesson.lesson_id, answers },
        { headers: authHeaders() }
      )
      setResults(res.data)
      setPhase('results')
      showReward(res.data.xp_earned, 0, res.data.progress?.new_badges || [], false, res.data.progress?.streak_recovered)
    } catch {
      setError('Could not submit answers. Please try again.')
      setPhase('questions')
    }
  }

  if (error && phase !== 'questions') return (
    <div style={{ textAlign: 'center', padding: '2rem' }}>
      <div style={{ color: '#ff2d78', marginBottom: 16, fontFamily: '"Exo 2"' }}>{error}</div>
      <button className="btn btn-cyan" onClick={onBack}>← Back</button>
    </div>
  )

  if (phase === 'loading')    return <Spinner label="PREPARING LESSON..." />
  if (phase === 'submitting') return <Spinner label="MARKING..." />

  const content = lesson?.content

  // ── Results phase ──
  if (phase === 'results' && results) {
    return (
      <div className="slide-up">
        <div className="arcade-card" style={{ padding: '1.5rem', marginBottom: '1.25rem', borderColor: `${color}44`, textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>{results.correct === results.total ? '🌟' : results.correct > 0 ? '👏' : '💪'}</div>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 18, color, marginBottom: 6 }}>
            {results.correct} / {results.total}
          </div>
          <div style={{ fontFamily: '"Exo 2"', color: '#8888aa', marginBottom: 12 }}>
            {results.overall_message}
          </div>
          <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color, fontSize: 18 }}>
            +{results.xp_earned} XP
          </div>
        </div>

        {results.results?.map((r: any, i: number) => (
          <div key={r.id} className="arcade-card" style={{
            padding: '1rem 1.2rem', marginBottom: '0.75rem',
            borderColor: r.correct ? '#39ff1444' : '#ff2d7844',
          }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{r.correct ? '✅' : '❌'}</span>
              <div>
                <div style={{ color: '#8888aa', fontSize: 13, marginBottom: 4, fontFamily: '"Exo 2"' }}>
                  Q{i + 1}: {lesson?.content.questions[i]?.question}
                </div>
                <div style={{ fontSize: 13, fontFamily: '"Exo 2"', color: r.correct ? '#39ff14' : '#ffaa44' }}>
                  {r.correct ? r.praise : r.explanation}
                </div>
              </div>
            </div>
          </div>
        ))}

        <button className="btn btn-solid-cyan" onClick={onDone}>← Back to Science World</button>
      </div>
    )
  }

  // ── Questions phase ──
  if (phase === 'questions' && content) {
    const allAnswered = content.questions.every(q => answers[q.id]?.trim().length > 0)
    return (
      <div className="slide-up">
        <div className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1.25rem', borderColor: `${color}44` }}>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color, marginBottom: 10 }}>
            ✏️ QUICK CHECK
          </div>
          <div style={{ color: '#c8c8e8', fontFamily: '"Exo 2"', fontSize: 13, fontStyle: 'italic' }}>
            Let's see what you remember from today's lesson!
          </div>
        </div>

        {content.questions.map((q, i) => (
          <div key={q.id} style={{ marginBottom: '1.2rem' }}>
            <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#ffd700', fontSize: 16, marginBottom: 6 }}>
              Q{i + 1}. {q.question}
            </div>
            <textarea
              className="arcade-input"
              rows={2}
              placeholder="Write your answer here…"
              value={answers[q.id] || ''}
              onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
            />
          </div>
        ))}

        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <button className="btn btn-cyan" onClick={() => setPhase('reading')}>← Review Lesson</button>
          <button className="btn btn-solid-cyan" disabled={!allAnswered} onClick={submitAnswers}>
            Submit Answers →
          </button>
        </div>
      </div>
    )
  }

  // ── Reading phase ──
  if (!content) return null

  return (
    <div className="slide-up">
      {/* Topic header */}
      <div className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1.25rem', borderColor: `${color}44` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 40 }}>{emoji}</div>
          <div>
            <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color, marginBottom: 4 }}>
              TODAY'S LESSON
            </div>
            <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#e0e0ff', fontSize: 20 }}>
              {content.subtopic}
            </div>
          </div>
        </div>
        <div style={{ marginTop: 12, color: '#c8c8e8', fontFamily: '"Exo 2"', fontSize: 14, lineHeight: 1.7 }}>
          {content.introduction}
        </div>
      </div>

      {/* Sections */}
      {content.sections?.map((section, i) => (
        <div key={i} className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1rem', borderColor: `${color}22` }}>
          <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color, fontSize: 18, marginBottom: 10 }}>
            {section.title}
          </div>

          {/* Image */}
          {section.image_search && !imgErrors[i] && (
            <div style={{ marginBottom: 12 }}>
              <img
                src={`https://source.unsplash.com/400x200/?${encodeURIComponent(section.image_search)}`}
                alt={section.image_search}
                onError={() => setImgErrors(e => ({ ...e, [i]: true }))}
                style={{
                  width: '100%', maxWidth: 400, height: 180,
                  objectFit: 'cover', borderRadius: 8,
                  border: `1px solid ${color}33`,
                }}
              />
              <div style={{ fontSize: 11, color: '#3a3a6a', fontFamily: '"Exo 2"', marginTop: 4 }}>
                📷 {section.image_search}
              </div>
            </div>
          )}

          <div style={{ color: '#c8c8e8', fontFamily: '"Exo 2"', fontSize: 14, lineHeight: 1.75, marginBottom: 10 }}>
            {section.explanation}
          </div>

          {section.fun_fact && (
            <div style={{
              background: `${color}11`, border: `1px solid ${color}33`,
              borderRadius: 8, padding: '0.6rem 0.9rem',
              fontFamily: '"Exo 2"', fontSize: 13, color,
            }}>
              💡 <strong>Fun fact:</strong> {section.fun_fact}
            </div>
          )}
        </div>
      ))}

      {/* Summary */}
      <div className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1rem', borderColor: '#ffd70033' }}>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#ffd700', marginBottom: 8 }}>
          📝 KEY POINTS
        </div>
        <div style={{ color: '#c8c8e8', fontFamily: '"Exo 2"', fontSize: 14, lineHeight: 1.7 }}>
          {content.summary}
        </div>
      </div>

      {/* Test hint */}
      {content.test_hint && (
        <div className="arcade-card" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem', borderColor: '#ff2d7833' }}>
          <div style={{ fontFamily: '"Exo 2"', fontSize: 13, color: '#ff8c00' }}>
            🎯 <strong>Friday test hint:</strong> {content.test_hint}
          </div>
        </div>
      )}

      {/* CTA */}
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-cyan" onClick={onBack}>← Back</button>
        <button className="btn btn-solid-cyan" onClick={() => setPhase('questions')}>
          Quick Check Questions →
        </button>
      </div>
    </div>
  )
}
