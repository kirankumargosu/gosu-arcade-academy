import { useState, useEffect } from 'react'
import { startReading, submitReading } from '../../api'
import { useProgress } from '../../hooks/useProgress'
import Spinner from '../shared/Spinner'
import type { ReadingSession, ReadingResult } from '../../types'

interface Props { theme: string; onBack: () => void }

type Phase = 'loading' | 'questions' | 'submitting' | 'results'

export default function ReadingComp({ theme, onBack }: Props) {
  const { showReward } = useProgress()
  const [phase, setPhase]       = useState<Phase>('loading')
  const [session, setSession]   = useState<ReadingSession | null>(null)
  const [answers, setAnswers]   = useState<Record<string, string>>({})
  const [result, setResult]     = useState<ReadingResult | null>(null)
  const [error, setError]       = useState('')

  useEffect(() => {
    startReading(theme)
      .then(s => { setSession(s); setPhase('questions') })
      .catch(() => setError('Could not load passage. Please try again.'))
  }, [theme])

  const allAnswered = session?.questions.every(q => answers[q.id]?.trim().length > 0) ?? false

  async function handleSubmit() {
    if (!session) return
    setPhase('submitting')
    try {
      const r = await submitReading(session.session_id, answers)
      setResult(r)
      setPhase('results')
      const prevLevel = r.progress.level - (r.progress.xp_gained >= 150 ? 1 : 0)
      showReward(r.xp_earned, r.coins_earned, r.progress.new_badges, r.progress.level > prevLevel, r.progress.streak_recovered)
    } catch {
      setError('Could not submit answers. Please try again.')
      setPhase('questions')
    }
  }

  if (error) return (
    <div className="slide-up" style={{ textAlign: 'center', padding: '2rem' }}>
      <div style={{ color: '#ff2d78', marginBottom: 16 }}>{error}</div>
      <button className="btn btn-cyan" onClick={onBack}>← Back</button>
    </div>
  )

  if (phase === 'loading') return <Spinner label="GENERATING..." />
  if (phase === 'submitting') return <Spinner label="MARKING..." />

  if (phase === 'results' && result) {
    const { score, results, questions } = result
    return (
      <div className="slide-up">
        {/* Score header */}
        <div style={{
          background: '#12122a',
          border: `1px solid ${score === 4 ? '#39ff14' : score >= 2 ? '#ffd700' : '#ff2d78'}44`,
          borderRadius: 12,
          padding: '1.5rem',
          marginBottom: '1.5rem',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>
            {score === 4 ? '🏆' : score >= 2 ? '⭐' : '💪'}
          </div>
          <div style={{
            fontFamily: '"Press Start 2P"',
            fontSize: 20,
            color: score === 4 ? '#39ff14' : score >= 2 ? '#ffd700' : '#ff2d78',
            textShadow: score === 4 ? '0 0 10px #39ff14' : undefined,
          }}>
            {score} / 4
          </div>
          <div style={{ color: '#8888aa', marginTop: 8, fontFamily: '"Rajdhani"', fontSize: 16 }}>
            {score === 4 ? 'Perfect! Outstanding work!' : score >= 2 ? 'Good effort — well done!' : 'Keep going, you\'re learning!'}
          </div>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center', gap: 20 }}>
            <span className="neon-cyan" style={{ fontFamily: '"Rajdhani"', fontWeight: 700 }}>+{result.xp_earned} XP</span>
            <span className="neon-yellow" style={{ fontFamily: '"Rajdhani"', fontWeight: 700 }}>+{result.coins_earned} 🪙</span>
          </div>
        </div>

        {/* Per-question feedback */}
        {results.map((r, i) => (
          <div key={r.id} className="arcade-card" style={{
            padding: '1rem 1.2rem',
            marginBottom: '0.75rem',
            borderColor: r.correct ? '#39ff1444' : '#ff2d7844',
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ fontSize: 20, flexShrink: 0 }}>{r.correct ? '✅' : '❌'}</span>
              <div>
                <div style={{ color: '#8888aa', fontSize: 13, marginBottom: 4, fontFamily: '"Exo 2"' }}>
                  Q{i + 1}: {questions[i]?.question}
                </div>
                <div style={{
                  color: r.correct ? '#39ff14' : '#ff8888',
                  fontSize: 14,
                  fontFamily: '"Exo 2"',
                }}>
                  {r.correct ? r.praise : r.explanation}
                </div>
              </div>
            </div>
          </div>
        ))}

        <button className="btn btn-solid-cyan" style={{ marginTop: 8 }} onClick={onBack}>
          ← Back to English World
        </button>
      </div>
    )
  }

  // Questions phase
  return (
    <div className="slide-up">
      {/* Passage */}
      <div className="arcade-card pixel-corners" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{
          fontFamily: '"Press Start 2P"',
          fontSize: 8,
          color: '#00f5ff',
          marginBottom: 12,
          letterSpacing: 2,
        }}>
          📜 READING PASSAGE
        </div>
        <div style={{
          color: '#c8c8e8',
          lineHeight: 1.85,
          fontSize: 15,
          fontFamily: '"Exo 2"',
        }}>
          {session?.passage}
        </div>
      </div>

      {/* Questions */}
      {session?.questions.map((q, i) => (
        <div key={q.id} style={{ marginBottom: '1.25rem' }}>
          <div style={{
            fontFamily: '"Rajdhani"',
            fontWeight: 700,
            color: '#ffd700',
            marginBottom: 6,
            fontSize: 16,
          }}>
            Q{i + 1}. {q.question}
          </div>
          <textarea
            className="arcade-input"
            rows={3}
            placeholder="Write your answer here…"
            value={answers[q.id] || ''}
            onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
          />
        </div>
      ))}

      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <button className="btn btn-cyan" onClick={onBack}>← Back</button>
        <button
          className="btn btn-solid-cyan"
          disabled={!allAnswered}
          onClick={handleSubmit}
        >
          Submit Answers →
        </button>
      </div>
    </div>
  )
}
