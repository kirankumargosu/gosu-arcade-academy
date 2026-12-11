import { useState, useEffect } from 'react'
import { getMathsSyllabus, getDailyStatus, getBossStatus, getMathsTheme } from '../api'
import MathsSessionComp from '../components/maths/MathsSession'
import Spinner from '../components/shared/Spinner'

type View = 'menu' | 'session'
interface SessionConfig { type: 'daily' | 'deep_dive' | 'boss'; topic: string; difficulty: string }

export default function MathsWorld() {
  const [view, setView]             = useState<View>('menu')
  const [topics, setTopics]         = useState<string[]>([])
  const [dailyDone, setDailyDone]   = useState(false)
  const [bossDone, setBossDone]     = useState(false)
  const [bossTheme, setBossTheme]   = useState('')
  const [schoolYear, setSchoolYear] = useState(8)
  const [session, setSession]       = useState<SessionConfig | null>(null)
  const [selTopic, setSelTopic]     = useState('')
  const [selDiff, setSelDiff]       = useState('medium')
  const [loading, setLoading]       = useState(true)

  useEffect(() => {
    Promise.all([getMathsSyllabus(), getDailyStatus(), getBossStatus(), getMathsTheme()])
      .then(([t, d, b, wt]) => {
        setTopics(t.topics)
        setSchoolYear(t.school_year)
        setSelTopic(t.topics[0])
        setDailyDone(d.completed_today)
        setBossDone(b.completed_this_week)
        setBossTheme(wt.boss_topic)
      })
      .finally(() => setLoading(false))
  }, [])

  function startSession(type: SessionConfig['type'], topic: string, difficulty: string) {
    setSession({ type, topic, difficulty })
    setView('session')
  }

  if (view === 'session' && session) return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <button className="btn btn-yellow" onClick={() => setView('menu')} style={{ fontSize: 12, padding: '0.4rem 0.9rem' }}>
          ← Back
        </button>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#ffd700', textShadow: '0 0 8px #ffd700' }}>
          {session.type === 'daily' ? '⚡ DAILY CHALLENGE'
            : session.type === 'boss' ? '⚔️ WEEKLY BOSS'
            : '🔬 DEEP DIVE'}
        </div>
      </div>
      <MathsSessionComp
        sessionType={session.type}
        topic={session.topic}
        difficulty={session.difficulty}
        onBack={() => setView('menu')}
      />
    </div>
  )

  if (loading) return (
    <div className="max-w-4xl mx-auto px-4 py-8"><Spinner label="LOADING..." /></div>
  )

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* World header */}
      <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
        <div style={{ fontSize: 56, marginBottom: 12 }}>➗</div>
        <div style={{
          fontFamily: '"Press Start 2P"', fontSize: 14,
          color: '#ffd700', textShadow: '0 0 12px #ffd700',
          marginBottom: 8,
        }}>
          MATHS WORLD
        </div>
        <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 16 }}>
          UK Year {schoolYear} Curriculum — Challenges, Deep Dives & Boss Fights
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Daily Challenge */}
        <div className="arcade-card" style={{
          padding: '1.5rem',
          borderColor: dailyDone ? '#39ff1444' : '#ffd70044',
          gridColumn: '1',
        }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>⚡</div>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: dailyDone ? '#39ff14' : '#ffd700', marginBottom: 6 }}>
            DAILY CHALLENGE
          </div>
          <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14, marginBottom: 12 }}>
            10 mixed questions · Resets daily
          </div>
          <div style={{ fontFamily: '"Exo 2"', color: '#c8c8e8', fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>
            Mixed topics from the Year {schoolYear} curriculum. 10 XP per correct answer, +20 bonus for perfect score!
          </div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#ffd700', fontSize: 14 }}>
              Up to 120 XP + 15 🪙
            </div>
          </div>
          {dailyDone ? (
            <div style={{
              background: '#39ff1422', border: '1px solid #39ff1444',
              borderRadius: 8, padding: '0.5rem 0.9rem',
              fontFamily: '"Press Start 2P"', fontSize: 8, color: '#39ff14',
              textAlign: 'center',
            }}>
              ✓ COMPLETED TODAY
            </div>
          ) : (
            <button
              className="btn btn-solid-yellow"
              style={{ width: '100%' }}
              onClick={() => startSession('daily', 'Mixed Topics', 'mixed')}
            >
              Start Daily Challenge →
            </button>
          )}
        </div>

        {/* Weekly Boss */}
        <div className="arcade-card" style={{
          padding: '1.5rem',
          borderColor: bossDone ? '#39ff1444' : '#ff2d7844',
        }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>⚔️</div>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: bossDone ? '#39ff14' : '#ff2d78', marginBottom: 6 }}>
            WEEKLY BOSS
          </div>
          <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14, marginBottom: 12 }}>
            15 hard questions · Resets weekly
          </div>
          <div style={{ fontFamily: '"Exo 2"', color: '#c8c8e8', fontSize: 13, lineHeight: 1.6, marginBottom: 8 }}>
            This week's boss topic:
          </div>
          <div style={{
            background: '#ff2d7811', border: '1px solid #ff2d7844',
            borderRadius: 8, padding: '0.5rem 0.9rem',
            fontFamily: '"Rajdhani"', fontWeight: 700, color: '#ff2d78',
            fontSize: 16, marginBottom: 12, textAlign: 'center',
          }}>
            {bossTheme}
          </div>
          <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#ff2d78', fontSize: 14, marginBottom: 12 }}>
            Up to 230 XP + 25 🪙
          </div>
          {bossDone ? (
            <div style={{
              background: '#39ff1422', border: '1px solid #39ff1444',
              borderRadius: 8, padding: '0.5rem 0.9rem',
              fontFamily: '"Press Start 2P"', fontSize: 8, color: '#39ff14',
              textAlign: 'center',
            }}>
              ✓ BOSS DEFEATED THIS WEEK
            </div>
          ) : (
            <button
              className="btn btn-pink"
              style={{ width: '100%', borderColor: '#ff2d7866' }}
              onClick={() => startSession('boss', bossTheme, 'hard')}
            >
              Challenge the Boss ⚔️
            </button>
          )}
        </div>
      </div>

      {/* Deep Dive - topic picker */}
      <div className="arcade-card" style={{ padding: '1.5rem', borderColor: '#00f5ff33' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span style={{ fontSize: 28 }}>🔬</span>
          <div>
            <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#00f5ff' }}>TOPIC DEEP DIVE</div>
            <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14 }}>
              5 targeted questions · Choose topic & difficulty · Available anytime
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          {/* Topic picker */}
          <div>
            <div style={{ fontFamily: '"Exo 2"', color: '#8888aa', fontSize: 12, marginBottom: 8 }}>SELECT TOPIC</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {topics.map(t => (
                <button
                  key={t}
                  onClick={() => setSelTopic(t)}
                  style={{
                    background: selTopic === t ? '#00f5ff22' : '#0a0a1a',
                    border: `1px solid ${selTopic === t ? '#00f5ff' : '#1e1e4a'}`,
                    borderRadius: 8, padding: '0.5rem 0.9rem',
                    color: selTopic === t ? '#00f5ff' : '#8888aa',
                    cursor: 'pointer', textAlign: 'left',
                    fontFamily: '"Exo 2"', fontSize: 13,
                    transition: 'all 0.15s',
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty picker */}
          <div>
            <div style={{ fontFamily: '"Exo 2"', color: '#8888aa', fontSize: 12, marginBottom: 8 }}>DIFFICULTY</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                { key: 'easy',   label: '🟢 Easy',   color: '#39ff14', desc: 'Straightforward questions' },
                { key: 'medium', label: '🟡 Medium', color: '#ffd700', desc: `Standard Year ${schoolYear} level` },
                { key: 'hard',   label: '🔴 Hard',   color: '#ff2d78', desc: 'Challenging — push yourself!' },
              ].map(d => (
                <button
                  key={d.key}
                  onClick={() => setSelDiff(d.key)}
                  style={{
                    background: selDiff === d.key ? d.color + '22' : '#0a0a1a',
                    border: `1px solid ${selDiff === d.key ? d.color : '#1e1e4a'}`,
                    borderRadius: 8, padding: '0.5rem 0.9rem',
                    color: selDiff === d.key ? d.color : '#8888aa',
                    cursor: 'pointer', textAlign: 'left',
                    fontFamily: '"Exo 2"', fontSize: 13,
                    transition: 'all 0.15s',
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{d.label}</div>
                  <div style={{ fontSize: 11, opacity: 0.7 }}>{d.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          className="btn btn-solid-cyan"
          disabled={!selTopic}
          onClick={() => startSession('deep_dive', selTopic, selDiff)}
        >
          Start Deep Dive: {selTopic} →
        </button>
      </div>
    </div>
  )
}
