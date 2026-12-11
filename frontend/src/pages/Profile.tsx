import { useEffect, useState } from 'react'
import { useProgress } from '../hooks/useProgress'
import { getHistory, getStudentProfile } from '../api'
import type { BadgeDef } from '../types'

interface History {
  reading: any[]
  writing: any[]
  maths: any[]
  activity: any[]
}

export default function Profile() {
  const { progress } = useProgress()
  const [history, setHistory] = useState<History | null>(null)
  const [activeTab, setActiveTab] = useState<'badges' | 'history'>('badges')
  const [schoolYear, setSchoolYear] = useState<number | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileMessage, setProfileMessage] = useState('')

  useEffect(() => {
    getHistory().then(setHistory).catch(() => {})
    getStudentProfile()
      .then(profile => setSchoolYear(profile.school_year))
      .catch(() => setProfileMessage('Could not load your profile. Please refresh and try again.'))
      .finally(() => setProfileLoading(false))
  }, [])

  if (!progress) return null

  const xpPct = Math.min(100, (progress.xp_in_level / progress.xp_needed) * 100)
  const badgesBySubject = {
    global:  progress.all_badges.filter((b: BadgeDef) => b.subject === 'global'),
    english: progress.all_badges.filter((b: BadgeDef) => b.subject === 'english'),
    maths:   progress.all_badges.filter((b: BadgeDef) => b.subject === 'maths'),
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Hero card */}
      <div style={{
        background: 'linear-gradient(135deg, #12122a, #1a1a3a)',
        border: '1px solid #00f5ff44',
        borderRadius: 16,
        padding: '2rem',
        marginBottom: '1.5rem',
        boxShadow: '0 0 30px rgba(0,245,255,0.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: '1.5rem' }}>
          <div style={{
            width: 80, height: 80,
            background: '#00f5ff11',
            border: '2px solid #00f5ff44',
            borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 40,
          }}>
            🧑‍🎓
          </div>
          <div>
            <div style={{
              fontFamily: '"Press Start 2P"', fontSize: 11,
              color: '#00f5ff', textShadow: '0 0 10px #00f5ff',
              marginBottom: 4,
            }}>
              LEVEL {progress.level}
            </div>
            <div style={{
              fontFamily: '"Rajdhani"', fontWeight: 700,
              color: '#ffd700', fontSize: 24,
              textShadow: '0 0 8px #ffd70066',
            }}>
              {progress.level_title}
            </div>
            <div style={{ color: '#5a5a8a', fontFamily: '"Exo 2"', fontSize: 13 }}>
              Total XP: {progress.xp.toLocaleString()}
            </div>
          </div>
        </div>

        {/* XP bar */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontFamily: '"Exo 2"', fontSize: 12, color: '#5a5a8a' }}>Progress to Level {progress.level + 1}</span>
            <span style={{ fontFamily: '"Exo 2"', fontSize: 12, color: '#00f5ff' }}>
              {progress.xp_in_level} / {progress.xp_needed} XP
            </span>
          </div>
          <div style={{ background: '#1e1e4a', borderRadius: 20, height: 14, overflow: 'hidden', border: '1px solid #2a2a5a' }}>
            <div style={{
              width: `${xpPct}%`, height: '100%',
              background: 'linear-gradient(90deg, #00f5ff, #bf5fff)',
              borderRadius: 20, transition: 'width 0.8s ease',
              boxShadow: '0 0 8px rgba(0,245,255,0.5)',
            }} />
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {[
            { icon: '⚡', label: 'Total XP', value: progress.xp.toLocaleString(), color: '#00f5ff' },
            { icon: '🔥', label: 'Streak', value: `${progress.streak} days`, color: '#ff8c00' },
            { icon: '🪙', label: 'Coins', value: progress.coins, color: '#ffd700' },
            { icon: '🏅', label: 'Badges', value: progress.badges.length, color: '#bf5fff' },
          ].map(s => (
            <div key={s.label} style={{
              background: '#0a0a1a', borderRadius: 10,
              padding: '0.75rem', textAlign: 'center',
              border: '1px solid #1e1e4a',
            }}>
              <div style={{ fontSize: 22, marginBottom: 4 }}>{s.icon}</div>
              <div style={{
                fontFamily: '"Rajdhani"', fontWeight: 700,
                color: s.color, fontSize: 18,
              }}>
                {s.value}
              </div>
              <div style={{ fontFamily: '"Exo 2"', color: '#3a3a6a', fontSize: 11 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <section className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#00f5ff', marginBottom: 10 }}>
          STUDENT PROFILE
        </div>
        <div style={{ fontFamily: '"Exo 2"', color: '#8888aa', fontSize: 13 }}>
          UK school year: {profileLoading ? 'Loading…' : schoolYear === null ? 'Unavailable' : `Year ${schoolYear}`}
        </div>
        {profileMessage && (
          <div role="status" style={{ color: '#ff2d78', fontFamily: '"Exo 2"', fontSize: 13, marginTop: 10 }}>
            {profileMessage}
          </div>
        )}
      </section>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: '1.25rem' }}>
        {(['badges', 'history'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              background: activeTab === tab ? '#00f5ff22' : 'transparent',
              border: `1px solid ${activeTab === tab ? '#00f5ff' : '#1e1e4a'}`,
              borderRadius: 8, padding: '0.5rem 1.2rem',
              color: activeTab === tab ? '#00f5ff' : '#5a5a8a',
              cursor: 'pointer', fontFamily: '"Exo 2"',
              fontWeight: 700, fontSize: 13, textTransform: 'uppercase',
            }}
          >
            {tab === 'badges' ? '🏅 Badges' : '📊 History'}
          </button>
        ))}
      </div>

      {/* Badges tab */}
      {activeTab === 'badges' && (
        <div className="slide-up">
          {(Object.entries(badgesBySubject) as [string, BadgeDef[]][]).map(([subject, badges]) => (
            <div key={subject} className="arcade-card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
              <div style={{
                fontFamily: '"Press Start 2P"', fontSize: 8,
                color: subject === 'english' ? '#bf5fff' : subject === 'maths' ? '#ffd700' : '#00f5ff',
                marginBottom: 16,
              }}>
                {subject === 'english' ? '📖 ENGLISH BADGES' : subject === 'maths' ? '➗ MATHS BADGES' : '🌟 GLOBAL BADGES'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 12 }}>
                {badges.map(b => {
                  const earned = progress.badges.includes(b.id)
                  return (
                    <div
                      key={b.id}
                      title={b.desc}
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center',
                        gap: 6, padding: '0.75rem',
                        background: earned ? '#1e1e4a' : '#0a0a1a',
                        borderRadius: 10,
                        border: `1px solid ${earned ? '#3a3a6a' : '#12122a'}`,
                        opacity: earned ? 1 : 0.35,
                        filter: earned ? 'none' : 'grayscale(1)',
                        transition: 'all 0.3s',
                      }}
                    >
                      <div style={{ fontSize: 30 }}>{b.icon}</div>
                      <div style={{
                        fontFamily: '"Exo 2"', fontSize: 10, fontWeight: 700,
                        color: earned ? '#c8c8e8' : '#3a3a6a',
                        textAlign: 'center', lineHeight: 1.3,
                      }}>
                        {b.label}
                      </div>
                      {earned && (
                        <div style={{
                          width: 6, height: 6, borderRadius: '50%',
                          background: '#39ff14',
                          boxShadow: '0 0 6px #39ff14',
                        }} />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* History tab */}
      {activeTab === 'history' && history && (
        <div className="slide-up">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {/* Recent activity */}
            <div className="arcade-card" style={{ padding: '1.25rem', gridColumn: '1 / -1' }}>
              <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#00f5ff', marginBottom: 12 }}>
                RECENT ACTIVITY
              </div>
              {history.activity.length === 0 ? (
                <div style={{ color: '#3a3a6a', fontFamily: '"Exo 2"', fontSize: 13 }}>No activity yet — start playing!</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {history.activity.slice(0, 12).map((a: any, i: number) => (
                    <div key={i} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '0.5rem 0.75rem',
                      background: '#0a0a1a', borderRadius: 8,
                      border: '1px solid #1e1e4a',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 16 }}>
                          {a.subject === 'english' ? '📖' : '➗'}
                        </span>
                        <div>
                          <div style={{ fontFamily: '"Exo 2"', fontSize: 13, color: '#c8c8e8', textTransform: 'capitalize' }}>
                            {a.subject} — {a.activity}
                          </div>
                          <div style={{ fontFamily: '"Exo 2"', fontSize: 11, color: '#3a3a6a' }}>
                            {new Date(a.created_at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <span style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#00f5ff', fontSize: 14 }}>
                          +{a.xp_earned} XP
                        </span>
                        {a.coins_earned > 0 && (
                          <span style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#ffd700', fontSize: 14 }}>
                            +{a.coins_earned} 🪙
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
