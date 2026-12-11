import { useState, useEffect } from 'react'
import axios from 'axios'
import ScienceLesson from '../components/science/ScienceLesson'
import ScienceWorksheet from '../components/science/ScienceWorksheet'
import Spinner from '../components/shared/Spinner'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

type View = 'menu' | 'lesson' | 'worksheet'

const SUBJECT_COLORS: Record<string, string> = {
  Physics:   '#00f5ff',
  Chemistry: '#ff8c00',
  Biology:   '#39ff14',
}

export default function ScienceWorld() {
  const [view,    setView]    = useState<View>('menu')
  const [weekly,  setWeekly]  = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchWeekly() }, [])

  function fetchWeekly() {
    setLoading(true)
    axios.get('/api/science/weekly', { headers: authHeaders() })
      .then(r => setWeekly(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  if (loading) return (
    <div className="max-w-3xl mx-auto px-4 py-8"><Spinner label="LOADING..." /></div>
  )

  const color = weekly ? (SUBJECT_COLORS[weekly.subject] || '#00f5ff') : '#00f5ff'

  if (view === 'lesson') return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <button className="btn" onClick={() => setView('menu')}
          style={{ fontSize: 12, padding: '0.4rem 0.9rem', background: `${color}22`, border: `1px solid ${color}44`, color }}>
          ← Back
        </button>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color, textShadow: `0 0 8px ${color}` }}>
          🔬 TODAY'S LESSON
        </div>
      </div>
      <ScienceLesson
        color={color}
        emoji={weekly?.emoji || '🔬'}
        onBack={() => setView('menu')}
        onDone={() => { fetchWeekly(); setView('menu') }}
      />
    </div>
  )

  if (view === 'worksheet') return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <button className="btn" onClick={() => setView('menu')}
          style={{ fontSize: 12, padding: '0.4rem 0.9rem', background: `${color}22`, border: `1px solid ${color}44`, color }}>
          ← Back
        </button>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#ff2d78', textShadow: '0 0 8px #ff2d78' }}>
          📋 FRIDAY WORKSHEET
        </div>
      </div>
      <ScienceWorksheet
        color={color}
        emoji={weekly?.emoji || '🔬'}
        topic={weekly?.topic || ''}
        part={weekly?.part || ''}
        onBack={() => setView('menu')}
        onDone={() => { fetchWeekly(); setView('menu') }}
      />
    </div>
  )

  // ── Menu ──
  if (!weekly) return (
    <div className="max-w-4xl mx-auto px-4 py-8" style={{ textAlign: 'center', color: '#3a3a6a', fontFamily: '"Exo 2"' }}>
      Could not load Science World. Please try again.
    </div>
  )

  const isFriday      = weekly.is_friday
  const daysLeft      = weekly.days_until_friday
  const lessonToday   = weekly.lesson_today
  const worksheetDone = weekly.worksheet_done
  const lessonsWeek   = weekly.lessons_this_week

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* World header */}
      <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
        <div style={{ fontSize: 56, marginBottom: 12 }}>{weekly.emoji}</div>
        <div style={{
          fontFamily: '"Press Start 2P"', fontSize: 14,
          color, textShadow: `0 0 12px ${color}`, marginBottom: 8,
        }}>
          SCIENCE WORLD
        </div>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: `${color}11`, border: `1px solid ${color}44`,
          borderRadius: 20, padding: '4px 14px', marginBottom: 8,
        }}>
          <span style={{ fontFamily: '"Exo 2"', fontWeight: 700, color, fontSize: 14 }}>
            {weekly.subject}
          </span>
        </div>
        <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 18 }}>
          This week: <span style={{ color, fontWeight: 700 }}>{weekly.topic} — {weekly.part}</span>
        </div>
       <div style={{ fontFamily: '"Exo 2"', color: '#5a5a8a', fontSize: 12, marginTop: 4 }}>
         UK Year {weekly.school_year} · {weekly.curriculum_stage} science
       </div>
      </div>

      {/* Friday countdown or test banner */}
      {isFriday ? (
        <div className="arcade-card" style={{
          padding: '1.25rem', marginBottom: '1.5rem',
          borderColor: '#ff2d7866',
          background: 'linear-gradient(135deg, #12122a, #1a0a1a)',
          textAlign: 'center',
        }}>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 11, color: '#ff2d78', textShadow: '0 0 12px #ff2d78', marginBottom: 8 }}>
            ⚔️ IT'S FRIDAY!
          </div>
          <div style={{ fontFamily: '"Exo 2"', color: '#c8c8e8', fontSize: 14 }}>
            Time for your weekly worksheet on <strong style={{ color: '#ff2d78' }}>{weekly.topic} {weekly.part}</strong>
          </div>
        </div>
      ) : (
        <div className="arcade-card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem', borderColor: '#ffd70033' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 24 }}>📅</span>
            <div>
              <div style={{ fontFamily: '"Exo 2"', fontWeight: 700, color: '#ffd700', fontSize: 14 }}>
                Friday worksheet in {daysLeft} day{daysLeft !== 1 ? 's' : ''}
              </div>
              <div style={{ fontFamily: '"Exo 2"', color: '#5a5a8a', fontSize: 12 }}>
                Keep studying — {lessonsWeek} lesson{lessonsWeek !== 1 ? 's' : ''} completed this week
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtopics this week */}
      <div className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1.5rem', borderColor: `${color}22` }}>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color, marginBottom: 12 }}>
          📖 THIS WEEK'S SUBTOPICS
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {weekly.subtopics?.map((sub: string, i: number) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              fontFamily: '"Exo 2"', fontSize: 13,
              color: i < lessonsWeek ? '#39ff14' : '#6868a0',
            }}>
              <span style={{ fontSize: 14 }}>{i < lessonsWeek ? '✓' : '○'}</span>
              {sub}
            </div>
          ))}
        </div>
      </div>

      {/* Action cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Daily lesson */}
        <div className="arcade-card" style={{ padding: '1.5rem', borderColor: `${color}33` }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>📚</div>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color, marginBottom: 6 }}>
            DAILY LESSON
          </div>
          <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14, marginBottom: 10 }}>
            Learn today's subtopic
          </div>
          <div style={{ fontFamily: '"Exo 2"', color: '#c8c8e8', fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>
            AI teaches the topic with explanations and images, then checks your understanding with quick questions.
          </div>
          <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color, fontSize: 14, marginBottom: 12 }}>
            Up to +6 XP
          </div>
          {isFriday ? (
            <div style={{
              background: '#3a3a6a22', border: '1px solid #3a3a6a44',
              borderRadius: 8, padding: '0.5rem', fontFamily: '"Exo 2"', fontSize: 12,
              color: '#3a3a6a', textAlign: 'center'
            }}>
              No lessons on test day!
            </div>
          ) : lessonToday ? (
            <div style={{
              background: '#39ff1422', border: '1px solid #39ff1444',
              borderRadius: 8, padding: '0.5rem',
              fontFamily: '"Press Start 2P"', fontSize: 8, color: '#39ff14', textAlign: 'center'
            }}>
              ✓ LESSON DONE TODAY
            </div>
          ) : (
            <button
              className="btn btn-solid-cyan"
              style={{ width: '100%', background: color, color: '#0a0a1a' }}
              onClick={() => setView('lesson')}
            >
              Start Today's Lesson →
            </button>
          )}
        </div>

        {/* Friday worksheet */}
        <div className="arcade-card" style={{ padding: '1.5rem', borderColor: '#ff2d7833' }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>📋</div>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#ff2d78', marginBottom: 6 }}>
            FRIDAY WORKSHEET
          </div>
          <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14, marginBottom: 10 }}>
            15 questions · Easy, Medium & Hard
          </div>
          <div style={{ fontFamily: '"Exo 2"', color: '#c8c8e8', fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>
            Test your knowledge with 5 easy, 5 medium and 5 hard questions. Bonus XP available for outstanding answers!
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 }}>
            {[
              { label: 'Easy × 5',   xp: '2 XP each',  color: '#39ff14' },
              { label: 'Medium × 5', xp: '5 XP each',  color: '#ffd700' },
              { label: 'Hard × 5',   xp: '10 XP each', color: '#ff2d78' },
            ].map(s => (
              <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: '"Exo 2"', fontSize: 12 }}>
                <span style={{ color: s.color }}>{s.label}</span>
                <span style={{ color: '#5a5a8a' }}>{s.xp}</span>
              </div>
            ))}
          </div>
          {worksheetDone ? (
            <div style={{
              background: '#39ff1422', border: '1px solid #39ff1444', borderRadius: 8,
              padding: '0.5rem', fontFamily: '"Press Start 2P"', fontSize: 8, color: '#39ff14', textAlign: 'center'
            }}>
              ✓ COMPLETED — +{worksheetDone.xp_earned} XP
            </div>
          ) : !isFriday ? (
            <div style={{
              background: '#1e1e4a', border: '1px solid #2a2a5a', borderRadius: 8,
              padding: '0.5rem', fontFamily: '"Exo 2"', fontSize: 12, color: '#3a3a6a', textAlign: 'center'
            }}>
              🔒 Available on Friday
            </div>
          ) : (
            <button className="btn btn-pink" style={{ width: '100%', borderColor: '#ff2d7866' }}
              onClick={() => setView('worksheet')}>
              Start Friday Worksheet ⚔️
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
