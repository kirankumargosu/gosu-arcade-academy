import { useState, useEffect } from 'react'
import axios from 'axios'
import { useProgress } from '../../hooks/useProgress'
import Spinner from '../shared/Spinner'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

interface WSQuestion {
  id:         string
  question:   string
  difficulty: string
  options:    string[]
}

interface Props {
  color:  string
  emoji:  string
  topic:  string
  part:   string
  onBack: () => void
  onDone: () => void
}

type Phase = 'loading' | 'questions' | 'submitting' | 'results'

const DIFF_COLORS: Record<string, string> = {
  easy:   '#39ff14',
  medium: '#ffd700',
  hard:   '#ff2d78',
}
const DIFF_XP: Record<string, number> = { easy: 2, medium: 5, hard: 10 }

export default function ScienceWorksheet({ color, emoji, topic, part, onBack, onDone }: Props) {
  const { showReward } = useProgress()
  const [phase,     setPhase]     = useState<Phase>('loading')
  const [wsId,      setWsId]      = useState<number>(0)
  const [questions, setQuestions] = useState<WSQuestion[]>([])
  const [answers,   setAnswers]   = useState<Record<string, string>>({})
  const [results,   setResults]   = useState<any>(null)
  const [current,   setCurrent]   = useState(0)
  const [error,     setError]     = useState('')

  useEffect(() => {
    axios.post('/api/science/worksheet/start', {}, { headers: authHeaders() })
      .then(r => {
        setWsId(r.data.worksheet_id)
        setQuestions(r.data.questions)
        setPhase('questions')
      })
      .catch(e => {
        setError(e?.response?.data?.detail || 'Could not load worksheet.')
        setPhase('questions')
      })
  }, [])

  async function handleSubmit() {
    setPhase('submitting')
    try {
      const res = await axios.post('/api/science/worksheet/submit',
        { worksheet_id: wsId, answers },
        { headers: authHeaders() }
      )
      setResults(res.data)
      setPhase('results')
      showReward(res.data.total_xp, 0, res.data.progress?.new_badges || [], false, res.data.progress?.streak_recovered)
    } catch {
      setError('Could not submit worksheet. Please try again.')
      setPhase('questions')
    }
  }

  if (phase === 'loading')    return <Spinner label="GENERATING WORKSHEET..." />
  if (phase === 'submitting') return <Spinner label="MARKING YOUR ANSWERS..." />

  if (error) return (
    <div style={{ textAlign: 'center', padding: '2rem' }}>
      <div style={{ color: '#ff2d78', marginBottom: 16, fontFamily: '"Exo 2"' }}>{error}</div>
      <button className="btn btn-cyan" onClick={onBack}>← Back</button>
    </div>
  )

  // ── Results ──
  if (phase === 'results' && results) {
    const total = results.total_correct
    return (
      <div className="slide-up">
        {/* Score card */}
        <div className="arcade-card" style={{ padding: '1.5rem', marginBottom: '1.5rem', textAlign: 'center', borderColor: `${color}44` }}>
          <div style={{ fontSize: 52, marginBottom: 8 }}>
            {total >= 12 ? '🏆' : total >= 8 ? '⭐' : total >= 5 ? '👏' : '💪'}
          </div>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 20, color, marginBottom: 6 }}>
            {total} / 15
          </div>
          <div style={{ color: '#8888aa', fontFamily: '"Exo 2"', fontSize: 14, marginBottom: '1rem', lineHeight: 1.6 }}>
            {results.overall_feedback}
          </div>

          {/* Score breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: '1rem' }}>
            {[
              { label: 'Easy',   score: results.score_easy,   total: 5, xp: results.score_easy * 2,   color: '#39ff14' },
              { label: 'Medium', score: results.score_medium, total: 5, xp: results.score_medium * 5, color: '#ffd700' },
              { label: 'Hard',   score: results.score_hard,   total: 5, xp: results.score_hard * 10,  color: '#ff2d78' },
            ].map(s => (
              <div key={s.label} style={{ background: '#0a0a1a', borderRadius: 8, padding: '0.75rem', border: `1px solid ${s.color}33` }}>
                <div style={{ fontFamily: '"Exo 2"', fontSize: 11, color: s.color, marginBottom: 4 }}>{s.label.toUpperCase()}</div>
                <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: s.color, fontSize: 18 }}>{s.score}/{s.total}</div>
                <div style={{ fontFamily: '"Exo 2"', fontSize: 11, color: '#5a5a8a' }}>+{s.xp} XP</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: results.bonus_xp > 0 ? '0.75rem' : 0 }}>
            <span style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color, fontSize: 18 }}>
              Base XP: +{results.base_xp}
            </span>
          </div>

          {results.bonus_xp > 0 && (
            <div style={{
              background: '#ffd70011', border: '1px solid #ffd70044',
              borderRadius: 8, padding: '0.6rem', marginBottom: '0.75rem',
              fontFamily: '"Exo 2"', color: '#ffd700', fontSize: 13,
            }}>
              🌟 Bonus XP: +{results.bonus_xp} — {results.bonus_reason}
            </div>
          )}

          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 14, color, textShadow: `0 0 10px ${color}` }}>
            TOTAL: +{results.total_xp} XP
          </div>
        </div>

        {/* Areas to revise */}
        {results.areas_to_revise?.length > 0 && (
          <div className="arcade-card" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem', borderColor: '#ff8c0033' }}>
            <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#ff8c00', marginBottom: 10 }}>
              📚 REVISE THESE AREAS
            </div>
            {results.areas_to_revise.map((a: string, i: number) => (
              <div key={i} style={{ color: '#c8c8e8', fontFamily: '"Exo 2"', fontSize: 13, marginBottom: 4 }}>
                → {a}
              </div>
            ))}
          </div>
        )}

        {/* Per-question breakdown */}
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#3a3a6a', marginBottom: 12 }}>
          QUESTION BREAKDOWN
        </div>
        {results.results?.map((r: any, i: number) => (
          <div key={r.id} className="arcade-card" style={{
            padding: '1rem 1.2rem', marginBottom: '0.75rem',
            borderColor: r.correct ? '#39ff1444' : '#ff2d7844',
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{r.correct ? '✅' : '❌'}</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ color: '#c8c8e8', fontFamily: '"Exo 2"', fontSize: 13 }}>{r.question}</span>
                  <span style={{
                    fontSize: 10, fontFamily: '"Exo 2"', fontWeight: 700,
                    color: DIFF_COLORS[r.difficulty],
                    background: `${DIFF_COLORS[r.difficulty]}22`,
                    border: `1px solid ${DIFF_COLORS[r.difficulty]}44`,
                    borderRadius: 20, padding: '1px 6px',
                  }}>{r.difficulty} +{DIFF_XP[r.difficulty]}XP</span>
                </div>
                {!r.correct && (
                  <div style={{ color: '#8888aa', fontSize: 12, fontFamily: '"Exo 2"', marginBottom: 4 }}>
                    Your answer: <span style={{ color: '#ff2d78' }}>{r.your_answer || '(none)'}</span>
                    {' · '}Correct: <span style={{ color: '#39ff14' }}>{r.correct_answer}</span>
                  </div>
                )}
                <div style={{ fontSize: 13, fontFamily: '"Exo 2"', color: r.correct ? '#39ff1488' : '#ffaa44', fontStyle: 'italic' }}>
                  💡 {r.explanation}
                </div>
              </div>
            </div>
          </div>
        ))}

        <button className="btn btn-solid-cyan" onClick={onDone}>← Back to Science World</button>
      </div>
    )
  }

  // ── Questions ──
  if (!questions.length) return null
  const q        = questions[current]
  const total    = questions.length
  const pctDone  = Math.round((current / total) * 100)
  const sections = [
    { label: 'Easy',   range: '1-5',   color: '#39ff14', xp: '2 XP each' },
    { label: 'Medium', range: '6-10',  color: '#ffd700', xp: '5 XP each' },
    { label: 'Hard',   range: '11-15', color: '#ff2d78', xp: '10 XP each' },
  ]
  const diffColor = DIFF_COLORS[q.difficulty] || color

  return (
    <div className="slide-up">
      {/* XP guide */}
      <div style={{ display: 'flex', gap: 10, marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {sections.map(s => (
          <div key={s.label} style={{
            background: `${s.color}11`, border: `1px solid ${s.color}44`,
            borderRadius: 8, padding: '0.4rem 0.8rem',
            fontFamily: '"Exo 2"', fontSize: 12,
          }}>
            <span style={{ color: s.color, fontWeight: 700 }}>{s.label}</span>
            <span style={{ color: '#5a5a8a' }}> Q{s.range} · {s.xp}</span>
          </div>
        ))}
      </div>

      {/* Progress */}
      <div style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: diffColor }}>
            Q{current + 1} — {q.difficulty.toUpperCase()}
          </span>
          <span style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14 }}>
            {current + 1} / {total}
          </span>
        </div>
        <div style={{ background: '#1e1e4a', borderRadius: 20, height: 8, overflow: 'hidden' }}>
          <div style={{
            width: `${pctDone}%`, height: '100%',
            background: `linear-gradient(90deg, ${diffColor}, ${diffColor}88)`,
            transition: 'width 0.4s ease', borderRadius: 20,
          }} />
        </div>
      </div>

      {/* Question card */}
      <div className="arcade-card pixel-corners" style={{ padding: '1.5rem', marginBottom: '1.25rem', borderColor: `${diffColor}44` }}>
        <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#e0e0ff', fontSize: 17, lineHeight: 1.5, marginBottom: '1.25rem' }}>
          {q.question}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {q.options.map(opt => {
            const letter   = opt.split(')')[0].trim()
            const selected = answers[q.id] === letter
            return (
              <button key={opt} onClick={() => setAnswers(a => ({ ...a, [q.id]: letter }))} style={{
                background: selected ? `${diffColor}22` : '#0a0a1a',
                border: `1px solid ${selected ? diffColor : '#1e1e4a'}`,
                borderRadius: 8, padding: '0.75rem 1rem',
                color: selected ? diffColor : '#c8c8e8',
                cursor: 'pointer', textAlign: 'left',
                fontFamily: '"Exo 2"', fontSize: 14,
                transition: 'all 0.15s',
                boxShadow: selected ? `0 0 8px ${diffColor}44` : 'none',
              }}>
                {opt}
              </button>
            )
          })}
        </div>
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-cyan" onClick={onBack} style={{ fontSize: 12 }}>← Exit</button>
          {current > 0 && (
            <button className="btn btn-cyan" onClick={() => setCurrent(c => c - 1)}>← Prev</button>
          )}
        </div>
        {current < total - 1 ? (
          <button className="btn btn-solid-yellow" disabled={!answers[q.id]}
            onClick={() => setCurrent(c => c + 1)}>
            Next →
          </button>
        ) : (
          <button className="btn btn-solid-yellow"
            disabled={Object.keys(answers).length < total}
            onClick={handleSubmit}>
            Submit Worksheet ✓
          </button>
        )}
      </div>

      {/* Answer dots */}
      <div style={{ display: 'flex', gap: 4, marginTop: 16, flexWrap: 'wrap' }}>
        {questions.map((sq, i) => {
          const dc = DIFF_COLORS[sq.difficulty]
          return (
            <div key={sq.id} onClick={() => setCurrent(i)} style={{
              width: 20, height: 20, borderRadius: 4,
              background: answers[sq.id] ? dc : '#1e1e4a',
              border: i === current ? `2px solid ${dc}` : '2px solid transparent',
              cursor: 'pointer', transition: 'all 0.15s',
              boxShadow: answers[sq.id] ? `0 0 4px ${dc}` : 'none',
            }} />
          )
        })}
      </div>
    </div>
  )
}
