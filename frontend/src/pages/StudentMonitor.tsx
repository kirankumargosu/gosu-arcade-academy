import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import type { BadgeDef } from '../types'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

interface StudentProgress {
  username:      string
  xp:            number
  level:         number
  level_title:   string
  streak:        number
  coins:         number
  last_date:     string | null
  badges:        string[]
  badge_count:   number
  xp_in_level:   number
  xp_needed:     number
  all_badges:    BadgeDef[]
  streak_status: string
}

const SUBJECT_COLORS: Record<string, string> = {
  english: '#bf5fff',
  maths:   '#ffd700',
  science: '#00f5ff',
  global:  '#39ff14',
}

export default function StudentMonitor() {
  const { userId }   = useParams<{ userId: string }>()
  const navigate     = useNavigate()
  const [student, setStudent]   = useState<StudentProgress | null>(null)
  const [history, setHistory]   = useState<any>(null)
  const [loading, setLoading]   = useState(true)
  const [error,   setError]     = useState('')

  useEffect(() => {
    Promise.all([
      axios.get(`/api/admin/student/${userId}/progress`, { headers: authHeaders() }),
      axios.get(`/api/admin/student/${userId}/history`,  { headers: authHeaders() }),
    ])
      .then(([p, h]) => { setStudent(p.data); setHistory(h.data) })
      .catch(e => setError(e?.response?.data?.detail || 'Could not load student data'))
      .finally(() => setLoading(false))
  }, [userId])

  if (loading) return (
    <div style={{ minHeight:'100vh', background:'#0a0a1a', display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#00f5ff' }}>LOADING...</div>
    </div>
  )

  if (error) return (
    <div style={{ maxWidth:600, margin:'4rem auto', padding:'2rem', textAlign:'center' }}>
      <div style={{ color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:16, marginBottom:16 }}>{error}</div>
      <button className="btn btn-cyan" onClick={() => navigate('/admin')}>← Back to Admin</button>
    </div>
  )

  if (!student) return null

  const xpPct    = Math.min(100, (student.xp_in_level / student.xp_needed) * 100)
  const isAtRisk = student.streak_status === 'at_risk'

  const recentActivity = history?.activity?.slice(0, 15) || []

  const thisWeek = (arr: any[]) => arr.filter((r: any) => {
    const d = new Date(r.created_at)
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    return d >= weekAgo
  })

  const weekReading = thisWeek(history?.reading || []).filter((r: any) => r.completed)
  const weekWriting = thisWeek(history?.writing || []).filter((r: any) => r.completed)
  const weekMaths   = thisWeek(history?.maths   || []).filter((r: any) => r.completed)
  const weekScience = thisWeek([...(history?.science_lessons || []), ...(history?.science_worksheets || [])]).filter((r: any) => r.completed)
  const weekXP      = thisWeek(history?.activity || []).reduce((sum: number, a: any) => sum + (a.xp_earned || 0), 0)

  const displayName = student.username.charAt(0).toUpperCase() + student.username.slice(1)

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:'2rem' }}>
        <button className="btn btn-pink" onClick={() => navigate('/admin')}
          style={{ fontSize:12, padding:'0.4rem 0.9rem' }}>← Admin Panel</button>
        <div>
          <div style={{ fontFamily:'"Press Start 2P"', fontSize:10, color:'#ff2d78', textShadow:'0 0 8px #ff2d78' }}>
            👁 MONITORING: {displayName.toUpperCase()}
          </div>
          <div style={{ fontFamily:'"Exo 2"', color:'#5a5a8a', fontSize:12, marginTop:3 }}>
            Admin view — read only
          </div>
        </div>
        <button className="btn btn-cyan"
          style={{ marginLeft:'auto', fontSize:12 }}
          onClick={() => navigate(`/admin/student/${userId}/history`)}>
          📊 Full History →
        </button>
      </div>

      {/* Student hero card */}
      <div style={{
        background:'linear-gradient(135deg,#12122a,#1a1a3a)',
        border:'1px solid #ff2d7844',
        borderRadius:16, padding:'1.75rem',
        marginBottom:'1.5rem',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:16, marginBottom:'1.5rem' }}>
          <div style={{
            width:64, height:64,
            background:'#ff2d7811', border:'2px solid #ff2d7844',
            borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:32,
          }}>🧑‍🎓</div>
          <div style={{ flex:1 }}>
            <div style={{ fontFamily:'"Press Start 2P"', fontSize:10, color:'#ff2d78', marginBottom:4 }}>
              LEVEL {student.level}
            </div>
            <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ffd700', fontSize:24 }}>
              {displayName}
            </div>
            <div style={{ color:'#5a5a8a', fontSize:13 }}>
              {student.level_title} · {student.xp.toLocaleString()} XP total
            </div>
          </div>
          {isAtRisk && (
            <div style={{
              background:'#ff8c0011', border:'2px solid #ff8c0088',
              borderRadius:10, padding:'0.75rem 1rem', textAlign:'center',
            }}>
              <div style={{ fontSize:28 }}>🔥</div>
              <div style={{ fontFamily:'"Press Start 2P"', fontSize:7, color:'#ff8c00', marginTop:4 }}>
                STREAK AT RISK
              </div>
            </div>
          )}
          {student.streak_status === 'today' && (
            <div style={{
              background:'#39ff1411', border:'2px solid #39ff1444',
              borderRadius:10, padding:'0.75rem 1rem', textAlign:'center',
            }}>
              <div style={{ fontSize:28 }}>✅</div>
              <div style={{ fontFamily:'"Press Start 2P"', fontSize:7, color:'#39ff14', marginTop:4 }}>
                ACTIVE TODAY
              </div>
            </div>
          )}
        </div>

        {/* XP bar */}
        <div style={{ marginBottom:'1.25rem' }}>
          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
            <span style={{ fontSize:12, color:'#5a5a8a' }}>Progress to Level {student.level + 1}</span>
            <span style={{ fontSize:12, color:'#00f5ff' }}>{student.xp_in_level} / {student.xp_needed} XP</span>
          </div>
          <div style={{ background:'#1e1e4a', borderRadius:20, height:12, overflow:'hidden', border:'1px solid #2a2a5a' }}>
            <div style={{
              width:`${xpPct}%`, height:'100%',
              background:'linear-gradient(90deg,#00f5ff,#bf5fff)',
              borderRadius:20, transition:'width 0.8s ease',
            }} />
          </div>
        </div>

        {/* Stats */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
          {[
            { icon:'🔥', label:'Streak',      value:`${student.streak} days`, color:'#ff8c00' },
            { icon:'🪙', label:'Coins',        value:student.coins,            color:'#ffd700' },
            { icon:'🏅', label:'Badges',       value:student.badge_count,      color:'#bf5fff' },
            { icon:'📅', label:'Last Active',  value: student.last_date
                ? new Date(student.last_date).toLocaleDateString('en-GB',{day:'numeric',month:'short'})
                : 'Never',
              color:'#00f5ff' },
          ].map(s => (
            <div key={s.label} style={{ background:'#0a0a1a', borderRadius:10, padding:'0.75rem', textAlign:'center', border:'1px solid #1e1e4a' }}>
              <div style={{ fontSize:20, marginBottom:4 }}>{s.icon}</div>
              <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:s.color, fontSize:18 }}>{s.value}</div>
              <div style={{ fontSize:11, color:'#3a3a6a' }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* This week */}
      <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#ffd700', marginBottom:12 }}>
        📊 THIS WEEK
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:10, marginBottom:'1.5rem' }}>
        {[
          { label:'Reading',  value:weekReading.length, icon:'📖', color:'#bf5fff' },
          { label:'Writing',  value:weekWriting.length, icon:'✍️',  color:'#bf5fff' },
          { label:'Maths',    value:weekMaths.length,   icon:'➗', color:'#ffd700'  },
          { label:'Science',  value:weekScience.length, icon:'🔬', color:'#00f5ff'  },
          { label:'XP',       value:weekXP,             icon:'⚡', color:'#39ff14'  },
        ].map(s => (
          <div key={s.label} className="arcade-card" style={{ padding:'0.9rem', textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{s.icon}</div>
            <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:s.color, fontSize:20 }}>{s.value}</div>
            <div style={{ fontSize:10, color:'#3a3a6a' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Badges */}
      {student.badges.length > 0 && (
        <>
          <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#bf5fff', marginBottom:12 }}>
            🏅 BADGES EARNED
          </div>
          <div className="arcade-card" style={{ padding:'1rem 1.25rem', marginBottom:'1.5rem' }}>
            <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
              {student.badges.map((bid: string) => {
                const b = student.all_badges.find((x: BadgeDef) => x.id === bid)
                return b ? (
                  <div key={bid} title={b.desc} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4, padding:'0.5rem' }}>
                    <span style={{ fontSize:28 }}>{b.icon}</span>
                    <span style={{ fontSize:10, color:'#5a5a8a', textAlign:'center', maxWidth:64 }}>{b.label}</span>
                  </div>
                ) : null
              })}
            </div>
          </div>
        </>
      )}

      {/* Recent activity */}
      <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#00f5ff', marginBottom:12 }}>
        📋 RECENT ACTIVITY
      </div>
      <div className="arcade-card" style={{ padding:'1.25rem' }}>
        {recentActivity.length === 0 ? (
          <div style={{ color:'#3a3a6a', fontSize:13, textAlign:'center', padding:'1rem', fontFamily:'"Exo 2"' }}>
            No activity yet
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {recentActivity.map((a: any, i: number) => (
              <div key={i} style={{
                display:'flex', alignItems:'center', justifyContent:'space-between',
                padding:'0.5rem 0.75rem',
                background:'#0a0a1a', borderRadius:8, border:'1px solid #1e1e4a',
              }}>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <span style={{ fontSize:16 }}>
                    {a.subject==='english'?'📖':a.subject==='maths'?'➗':a.subject==='science'?'🔬':'⚡'}
                  </span>
                  <div>
                    <div style={{ color:'#c8c8e8', fontSize:13, fontFamily:'"Exo 2"', textTransform:'capitalize' }}>
                      {a.subject} — {a.activity.replace(/_/g,' ')}
                    </div>
                    {a.detail && <div style={{ color:'#3a3a6a', fontSize:11, fontFamily:'"Exo 2"' }}>{a.detail}</div>}
                  </div>
                </div>
                <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                  {a.xp_earned > 0 && (
                    <span style={{ color:'#00f5ff', fontFamily:'"Rajdhani"', fontWeight:700, fontSize:14 }}>
                      +{a.xp_earned} XP
                    </span>
                  )}
                  <span style={{ color:'#3a3a6a', fontSize:11, fontFamily:'"Exo 2"' }}>
                    {new Date(a.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
