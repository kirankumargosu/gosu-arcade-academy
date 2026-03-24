import { useState, useEffect } from 'react'
import { startWriting, submitDraft } from '../../api'
import { useProgress } from '../../hooks/useProgress'
import Spinner from '../shared/Spinner'
import type { WritingSession, DraftResult } from '../../types'

interface Props { theme: string; onBack: () => void }
type Phase = 'loading' | 'draft1' | 'submitting' | 'feedback1' | 'draft2' | 'feedback2' | 'draft3' | 'final'

const STEP_LABELS = ['Draft 1', 'Draft 2', 'Final Draft', 'Done!']
const phaseToStep: Record<Phase, number> = {
  loading: 0, draft1: 0, submitting: 0,
  feedback1: 0, draft2: 1, feedback2: 1,
  draft3: 2, final: 3,
}

export default function WritingComp({ theme, onBack }: Props) {
  const { showReward } = useProgress()
  const [phase, setPhase]         = useState<Phase>('loading')
  const [session, setSession]     = useState<WritingSession | null>(null)
  const [draft, setDraft]         = useState('')
  const [prevDraft, setPrevDraft] = useState('')
  const [feedback, setFeedback]   = useState<DraftResult | null>(null)
  const [error, setError]         = useState('')
  const [draftNum, setDraftNum]   = useState(1)

  useEffect(() => {
    startWriting(theme)
      .then(s => { setSession(s); setPhase('draft1') })
      .catch(() => setError('Could not load writing prompt. Please try again.'))
  }, [theme])

  async function handleSubmitDraft(num: number) {
    if (!session || !draft.trim()) return
    setPhase('submitting')
    try {
      const r = await submitDraft(session.session_id, draft, num)
      setFeedback(r)
      setPrevDraft(draft)
      setDraft('')
      if (r.is_final) {
        setPhase('final')
        showReward(r.xp_earned!, r.coins_earned!, r.progress!.new_badges, false, r.progress?.streak_recovered)
      } else {
        setPhase(num === 1 ? 'feedback1' : 'feedback2')
      }
    } catch {
      setError('Could not submit draft. Please try again.')
      setPhase(num === 1 ? 'draft1' : num === 2 ? 'draft2' : 'draft3')
    }
  }

  if (error) return (
    <div className="slide-up" style={{ textAlign: 'center', padding: '2rem' }}>
      <div style={{ color: '#ff2d78', marginBottom: 16 }}>{error}</div>
      <button className="btn btn-purple" onClick={onBack}>← Back</button>
    </div>
  )

  if (phase === 'loading' || phase === 'submitting') return (
    <Spinner label={phase === 'loading' ? 'LOADING...' : 'REVIEWING...'} />
  )

  const stepIdx = phaseToStep[phase]
  const wordCount = draft.split(/\s+/).filter(Boolean).length

  return (
    <div className="slide-up">
      {/* Step tracker */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.5rem' }}>
        {STEP_LABELS.map((label, i) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', flex: i < STEP_LABELS.length - 1 ? 1 : 'none' }}>
            <div style={{
              width: 32, height: 32,
              borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 700,
              background: i <= stepIdx ? '#bf5fff' : '#1e1e4a',
              color: i <= stepIdx ? '#fff' : '#3a3a6a',
              boxShadow: i === stepIdx ? '0 0 10px rgba(191,95,255,0.6)' : 'none',
              transition: 'all 0.4s',
              flexShrink: 0,
              fontFamily: '"Exo 2"',
            }}>
              {i < stepIdx ? '✓' : i + 1}
            </div>
            {i < STEP_LABELS.length - 1 && (
              <div style={{
                flex: 1, height: 2,
                background: i < stepIdx ? '#bf5fff' : '#1e1e4a',
                transition: 'background 0.4s',
              }} />
            )}
          </div>
        ))}
      </div>

      {/* Prompt */}
      <div className="arcade-card" style={{
        padding: '1rem 1.25rem',
        marginBottom: '1.25rem',
        borderColor: '#bf5fff44',
      }}>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#bf5fff', marginBottom: 8 }}>
          ✏️ WRITING PROMPT
        </div>
        <div style={{ color: '#c8c8e8', lineHeight: 1.7, fontFamily: '"Exo 2"', fontSize: 15 }}>
          {session?.prompt}
        </div>
      </div>

      {/* Draft input phases */}
      {(['draft1', 'draft2', 'draft3'] as Phase[]).includes(phase) && (
        <>
          {prevDraft && (
            <div className="arcade-card" style={{ padding: '0.9rem 1.1rem', marginBottom: '1rem', opacity: 0.7 }}>
              <div style={{ fontFamily: '"Press Start 2P"', fontSize: 7, color: '#3a3a6a', marginBottom: 6 }}>
                PREVIOUS DRAFT
              </div>
              <div style={{ color: '#6868a0', fontSize: 13, fontFamily: '"Exo 2"', lineHeight: 1.6, maxHeight: 120, overflow: 'auto' }}>
                {prevDraft}
              </div>
            </div>
          )}
          <div style={{
            fontFamily: '"Rajdhani"', fontWeight: 700,
            color: '#bf5fff', marginBottom: 8, fontSize: 16,
          }}>
            {phase === 'draft3' ? 'Final Draft' : phase === 'draft2' ? 'Revised Draft 2' : 'Your Draft 1'}
            {prevDraft && <span style={{ color: '#3a3a6a', fontWeight: 400, fontSize: 13, marginLeft: 8 }}>
              — use the feedback to improve!
            </span>}
          </div>
          <textarea
            className="arcade-input"
            rows={10}
            placeholder="Start writing here… Don't worry about being perfect, just write!"
            value={draft}
            onChange={e => setDraft(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <span style={{ color: '#3a3a6a', fontFamily: '"Exo 2"', fontSize: 13 }}>
              {wordCount} words
            </span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-purple" onClick={onBack}>← Back</button>
              <button
                className="btn btn-solid-cyan"
                disabled={draft.trim().length < 20}
                onClick={() => {
                  const num = phase === 'draft1' ? 1 : phase === 'draft2' ? 2 : 3
                  handleSubmitDraft(num)
                }}
              >
                {phase === 'draft3' ? 'Submit Final Draft 🏁' : 'Get Feedback →'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Feedback phases */}
      {(['feedback1', 'feedback2'] as Phase[]).includes(phase) && feedback && (
        <FeedbackView
          feedback={feedback}
          draftNum={phase === 'feedback1' ? 1 : 2}
          onContinue={() => {
            setPhase(phase === 'feedback1' ? 'draft2' : 'draft3')
            setDraftNum(phase === 'feedback1' ? 2 : 3)
          }}
        />
      )}

      {/* Final result */}
      {phase === 'final' && feedback && (
        <FinalView feedback={feedback} onBack={onBack} />
      )}
    </div>
  )
}

function FeedbackView({ feedback, draftNum, onContinue }: {
  feedback: DraftResult; draftNum: number; onContinue: () => void
}) {
  return (
    <div className="slide-up">
      <div className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1rem', borderColor: '#ffd70044' }}>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#ffd700', marginBottom: 12 }}>
          📋 FEEDBACK ON DRAFT {draftNum}
        </div>
        <div style={{ color: '#c8c8e8', lineHeight: 1.7, marginBottom: '1rem', fontFamily: '"Exo 2"' }}>
          {feedback.feedback}
        </div>
        <div style={{ marginBottom: '0.75rem' }}>
          <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#39ff14', marginBottom: 6, fontSize: 14 }}>
            👍 What you did well:
          </div>
          {feedback.positives.map((p, i) => (
            <div key={i} style={{ color: '#c8c8e8', paddingLeft: 12, marginBottom: 4, fontSize: 14, fontFamily: '"Exo 2"' }}>
              • {p}
            </div>
          ))}
        </div>
        <div>
          <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#ff8c00', marginBottom: 6, fontSize: 14 }}>
            💡 To improve:
          </div>
          {feedback.suggestions.map((s, i) => (
            <div key={i} style={{ color: '#c8c8e8', paddingLeft: 12, marginBottom: 4, fontSize: 14, fontFamily: '"Exo 2"' }}>
              • {s}
            </div>
          ))}
        </div>
      </div>
      <button className="btn btn-solid-cyan" onClick={onContinue}>
        Write Draft {draftNum + 1} →
      </button>
    </div>
  )
}

function FinalView({ feedback, onBack }: { feedback: DraftResult; onBack: () => void }) {
  const rating = feedback.rating ?? 0
  return (
    <div className="slide-up">
      <div className="arcade-card" style={{
        padding: '1.5rem',
        marginBottom: '1rem',
        borderColor: rating >= 8 ? '#39ff1444' : '#ffd70044',
        textAlign: 'center',
      }}>
        <div style={{ fontSize: 56, marginBottom: 8 }}>
          {rating >= 8 ? '🏆' : rating >= 6 ? '⭐' : '💪'}
        </div>
        <div style={{
          fontFamily: '"Press Start 2P"',
          fontSize: 24,
          color: rating >= 8 ? '#39ff14' : rating >= 6 ? '#ffd700' : '#ff8c00',
          textShadow: rating >= 8 ? '0 0 15px #39ff14' : undefined,
          marginBottom: 8,
        }}>
          {rating} / 10
        </div>
        <div style={{ color: '#8888aa', fontFamily: '"Rajdhani"', fontSize: 16, marginBottom: '1rem' }}>
          {rating >= 8 ? 'Excellent work — truly impressive!' : rating >= 6 ? 'Well done, great effort!' : 'Good attempt — keep practising!'}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: '1.25rem' }}>
          <span className="neon-cyan" style={{ fontFamily: '"Rajdhani"', fontWeight: 700, fontSize: 18 }}>
            +{feedback.xp_earned} XP
          </span>
          <span className="neon-yellow" style={{ fontFamily: '"Rajdhani"', fontWeight: 700, fontSize: 18 }}>
            +{feedback.coins_earned} 🪙
          </span>
        </div>
        <div style={{ textAlign: 'left' }}>
          <div style={{ color: '#c8c8e8', lineHeight: 1.7, marginBottom: '0.75rem', fontFamily: '"Exo 2"' }}>
            {feedback.feedback}
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#39ff14', marginBottom: 6, fontSize: 14 }}>
              👍 Strengths:
            </div>
            {feedback.positives.map((p, i) => (
              <div key={i} style={{ color: '#c8c8e8', paddingLeft: 12, marginBottom: 3, fontSize: 14, fontFamily: '"Exo 2"' }}>• {p}</div>
            ))}
          </div>
        </div>
      </div>
      <button className="btn btn-solid-cyan" onClick={onBack}>← Back to English World</button>
    </div>
  )
}
