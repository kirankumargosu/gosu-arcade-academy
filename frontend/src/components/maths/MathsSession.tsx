import { useState, useEffect, useCallback } from 'react'
import { startMaths, submitMaths } from '../../api'
import { useProgress } from '../../hooks/useProgress'
import Spinner from '../shared/Spinner'
import type { MathsSession, MathsResult } from '../../types'

interface Props {
  subtopic?: string
  sessionType: 'daily' | 'deep_dive' | 'boss'
  topic: string
  difficulty?: string
  onBack: () => void
}

type Phase = 'loading' | 'questions' | 'submitting' | 'results'

export default function MathsSessionComp({ sessionType, topic, subtopic = '', difficulty = 'mixed', onBack }: Props) {
  const { showReward } = useProgress()
  const [phase, setPhase]       = useState<Phase>('loading')
  const [session, setSession]   = useState<MathsSession | null>(null)
  const [answers, setAnswers]   = useState<Record<string, string>>({})
  const [result, setResult]     = useState<MathsResult | null>(null)
  const [current, setCurrent]   = useState(0)
  const [error, setError]       = useState('')

  useEffect(() => {
    startMaths(sessionType, topic, difficulty, subtopic)
      .then(s => { setSession(s); setPhase('questions') })
      .catch(() => setError('Could not generate questions. Please try again.'))
  }, [sessionType, topic, difficulty])

  async function handleSubmit() {
    if (!session) return
    setPhase('submitting')
    try {
      const r = await submitMaths(session.session_id, answers)
      setResult(r)
      setPhase('results')
      showReward(r.xp_earned, r.coins_earned, r.progress.new_badges, false, r.progress.streak_recovered)
    } catch {
      setError('Could not submit. Please try again.')
      setPhase('questions')
    }
  }

  if (error) return (
    <div className="slide-up" style={{ textAlign: 'center', padding: '2rem' }}>
      <div style={{ color: '#ff2d78', marginBottom: 16 }}>{error}</div>
      <button className="btn btn-yellow" onClick={onBack}>← Back</button>
    </div>
  )

  if (phase === 'loading') return <Spinner label="GENERATING..." />
  if (phase === 'submitting') return <Spinner label="MARKING..." />

  if (phase === 'results' && result) {
    const pct = result.percentage
    const color = pct === 100 ? '#39ff14' : pct >= 70 ? '#ffd700' : pct >= 40 ? '#ff8c00' : '#ff2d78'
    return (
      <div className="slide-up">
        {/* Score */}
        <div className="arcade-card" style={{
          padding: '1.5rem', marginBottom: '1.5rem',
          textAlign: 'center', borderColor: `${color}44`,
        }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>
            {pct === 100 ? '🏆' : pct >= 70 ? '⭐' : pct >= 40 ? '👍' : '💪'}
          </div>
          <div style={{
            fontFamily: '"Press Start 2P"', fontSize: 22,
            color, textShadow: `0 0 12px ${color}`, marginBottom: 6,
          }}>
            {result.score} / {result.total}
          </div>
          <div style={{ color: '#8888aa', fontFamily: '"Rajdhani"', fontSize: 16, marginBottom: 12 }}>
            {pct}% — {pct === 100 ? 'Perfect score! Amazing!' : pct >= 70 ? 'Great job!' : pct >= 40 ? 'Good effort!' : 'Keep practising!'}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 20 }}>
            <span className="neon-yellow" style={{ fontFamily: '"Rajdhani"', fontWeight: 700, fontSize: 18 }}>+{result.xp_earned} XP</span>
            <span className="neon-yellow" style={{ fontFamily: '"Rajdhani"', fontWeight: 700, fontSize: 18 }}>+{result.coins_earned} 🪙</span>
          </div>
        </div>

        {/* Per-question breakdown */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#ffd700', marginBottom: 12 }}>
            QUESTION BREAKDOWN
          </div>
          {result.results.map((r, i) => (
            <div key={r.id} className="arcade-card" style={{
              padding: '1rem 1.2rem', marginBottom: '0.75rem',
              borderColor: r.correct ? '#39ff1444' : '#ff2d7844',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <span style={{ fontSize: 18, flexShrink: 0 }}>{r.correct ? '✅' : '❌'}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ color: '#c8c8e8', fontSize: 14, marginBottom: 4, fontFamily: '"Exo 2"' }}>
                    {r.question}
                  </div>
                  {!r.correct && (
                    <div style={{ color: '#8888aa', fontSize: 13, fontFamily: '"Exo 2"' }}>
                      <span style={{ color: '#ff2d78' }}>Your answer: {r.your_answer || '(none)'}</span>
                      {' · '}
                      <span style={{ color: '#39ff14' }}>Correct: {r.correct_answer}</span>
                    </div>
                  )}
                  <div style={{
                    marginTop: 6, fontSize: 13, fontFamily: '"Exo 2"',
                    color: r.correct ? '#39ff1488' : '#ffaa44',
                    fontStyle: 'italic',
                  }}>
                    💡 {r.explanation}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <button className="btn btn-solid-yellow" onClick={onBack}>← Back to Maths World</button>
      </div>
    )
  }

  if (!session) return null

  const q      = session.questions[current]
  const total  = session.questions.length
  const pctDone = Math.round(((current) / total) * 100)

  // Session type label
  const typeLabel = sessionType === 'daily' ? '⚡ DAILY CHALLENGE'
    : sessionType === 'boss' ? '⚔️ WEEKLY BOSS'
    : '🔬 DEEP DIVE'
  const typeColor = sessionType === 'daily' ? '#ffd700'
    : sessionType === 'boss' ? '#ff2d78'
    : '#00f5ff'

  return (
    <div className="slide-up">
      {/* Header */}
      <div style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: typeColor }}>{typeLabel}</span>
          <span style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14 }}>
            {current + 1} / {total}
          </span>
        </div>
        {/* Progress bar */}
        <div style={{ background: '#1e1e4a', borderRadius: 20, height: 8, overflow: 'hidden' }}>
          <div style={{
            width: `${pctDone}%`, height: '100%',
            background: `linear-gradient(90deg, ${typeColor}, ${typeColor}88)`,
            transition: 'width 0.4s ease',
            borderRadius: 20,
          }} />
        </div>
        <div style={{ color: '#3a3a6a', fontSize: 12, marginTop: 4, fontFamily: '"Exo 2"' }}>
          Topic: {topic}
        </div>
      </div>

      {/* Question card */}
      <div className="arcade-card pixel-corners" style={{
        padding: '1.5rem', marginBottom: '1.25rem',
        borderColor: `${typeColor}44`,
      }}>
        <div style={{
          fontFamily: '"Rajdhani"', fontWeight: 700,
          color: '#e0e0ff', fontSize: 18, lineHeight: 1.5, marginBottom: '1.25rem',
        }}>
          {q.question}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {q.options.map(opt => {
            const letter = opt.split(')')[0].trim()
            const selected = answers[q.id] === letter
            return (
              <button
                key={opt}
                onClick={() => setAnswers(a => ({ ...a, [q.id]: letter }))}
                style={{
                  background: selected ? `${typeColor}22` : '#0a0a1a',
                  border: `1px solid ${selected ? typeColor : '#1e1e4a'}`,
                  borderRadius: 8, padding: '0.75rem 1rem',
                  color: selected ? typeColor : '#c8c8e8',
                  cursor: 'pointer', textAlign: 'left',
                  fontFamily: '"Exo 2"', fontSize: 14,
                  transition: 'all 0.15s',
                  boxShadow: selected ? `0 0 8px ${typeColor}44` : 'none',
                }}
              >
                {opt}
              </button>
            )
          })}
        </div>
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-cyan" onClick={onBack}>← Exit</button>
          {current > 0 && (
            <button className="btn btn-cyan" onClick={() => setCurrent(c => c - 1)}>← Prev</button>
          )}
        </div>
        {current < total - 1 ? (
          <button
            className="btn btn-solid-yellow"
            disabled={!answers[q.id]}
            onClick={() => setCurrent(c => c + 1)}
          >
            Next →
          </button>
        ) : (
          <button
            className="btn btn-solid-yellow"
            disabled={Object.keys(answers).length < total}
            onClick={handleSubmit}
          >
            Submit All ✓
          </button>
        )}
      </div>

      {/* Answer dots */}
      <div style={{ display: 'flex', gap: 4, marginTop: 16, flexWrap: 'wrap' }}>
        {session.questions.map((sq, i) => (
          <div
            key={sq.id}
            onClick={() => setCurrent(i)}
            style={{
              width: 20, height: 20, borderRadius: 4,
              background: answers[sq.id] ? typeColor : '#1e1e4a',
              border: i === current ? `2px solid ${typeColor}` : '2px solid transparent',
              cursor: 'pointer', transition: 'all 0.15s',
              boxShadow: answers[sq.id] ? `0 0 4px ${typeColor}` : 'none',
            }}
          />
        ))}
      </div>
    </div>
  )
}
