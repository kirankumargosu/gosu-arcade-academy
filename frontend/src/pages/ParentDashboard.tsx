import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import type { BadgeDef } from '../types'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

interface ChildProgress {
  user_id:       number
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

export default function ParentDashboard() {
  const { logout }   = useAuth()
  const navigate     = useNavigate()
  const [children,   setChildren]   = useState<ChildProgress[]>([])
  const [selChild,   setSelChild]   = useState<ChildProgress | null>(null)
  const [history,    setHistory]    = useState<any>(null)
  const [loading,    setLoading]    = useState(true)
  const [histLoading,setHistLoading]= useState(false)
  const [error,      setError]      = useState('')

  useEffect(() => {
    axios.get('/api/parent/children', { headers: authHeaders() })
      .then(r => {
        setChildren(r.data.children)
        if (r.data.children.length > 0) {
          setSelChild(r.data.children[0])
          loadHistory(r.data.children[0].user_id)
        }
      })
      .catch(e => setError(e?.response?.data?.detail || 'Could not load children data'))
      .finally(() => setLoading(false))
  }, [])

  function loadHistory(childId: number) {
    setHistLoading(true)
    axios.get(`/api/parent/child/${childId}/history`, { headers: authHeaders() })
      .then(r => setHistory(r.data))
      .catch(() => setHistory(null))
      .finally(() => setHistLoading(false))
  }

  function switchChild(child: ChildProgress) {
    setSelChild(child)
    setHistory(null)
    loadHistory(child.user_id)
  }

  if (loading) return (
    <div style={{ minHeight:'100vh', background:'#0a0a1a', display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#00f5ff', textShadow:'0 0 8px #00f5ff' }}>LOADING...</div>
    </div>
  )

  if (error) return (
    <div style={{ minHeight:'100vh', background:'#0a0a1a', display:'flex', alignItems:'center', justifyContent:'center', padding:'2rem' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ fontSize:48, marginBottom:16 }}>⚠️</div>
        <div style={{ fontFamily:'"Exo 2"', color:'#ff2d78', fontSize:16, marginBottom:24, lineHeight:1.6 }}>{error}</div>
        <div style={{ display:'flex', gap:12, justifyContent:'center' }}>
          <button className="btn btn-cyan" onClick={() => window.location.reload()}>🔄 Try Again</button>
          <button className="btn" onClick={logout}
            style={{ background:'transparent', border:'1px solid #1e1e4a', color:'#5a5a8a' }}>
            ⏏ Logout
          </button>
        </div>
      </div>
    </div>
  )

  const child = selChild
  if (!child) return null

  const xpPct    = Math.min(100, (child.xp_in_level / child.xp_needed) * 100)
  const isAtRisk = child.streak_status === 'at_risk'
  const recentActivity = history?.activity?.slice(0, 10) || []

  const thisWeek = (arr: any[]) => arr?.filter((r: any) => {
    const d = new Date(r.created_at)
    return d >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  }) || []

  const weekReading = thisWeek(history?.reading).filter((r: any) => r.completed)
  const weekWriting = thisWeek(history?.writing).filter((r: any) => r.completed)
  const weekMaths   = thisWeek(history?.maths).filter((r: any) => r.completed)
  const weekScience = thisWeek([...(history?.science_lessons || []), ...(history?.science_worksheets || [])]).filter((r: any) => r.completed)
  const weekXP      = thisWeek(history?.activity).reduce((sum: number, a: any) => sum + (a.xp_earned || 0), 0)

  const displayName = child.username.charAt(0).toUpperCase() + child.username.slice(1)

  return (
    <div style={{ minHeight:'100vh', background:'#0a0a1a', fontFamily:'"Exo 2", sans-serif' }}>
      {/* Header */}
      <header style={{
        background: 'rgba(10,10,26,0.97)', borderBottom: '1px solid #1e1e4a',
        padding: '0 1rem', height: 56,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <span style={{ fontSize:22 }}>🎮</span>
          <div>
            <div style={{ fontFamily:'"Press Start 2P"', fontSize:7, color:'#00f5ff', textShadow:'0 0 8px #00f5ff' }}>GOSU'S</div>
            <div style={{ fontFamily:'"Rajdhani"', fontSize:14, fontWeight:700, color:'#ffd700', letterSpacing:1.5 }}>ARCADE ACADEMY</div>
          </div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ background:'#bf5fff11', border:'1px solid #bf5fff44', borderRadius:20, padding:'3px 10px', fontFamily:'"Exo 2"', fontWeight:700, fontSize:12, color:'#bf5fff' }}>
            👁 Parent View
          </div>
          <button onClick={logout} className="btn"
            style={{ fontSize:11, padding:'0.3rem 0.7rem', background:'transparent', border:'1px solid #1e1e4a', color:'#5a5a8a' }}>
            ⏏ Logout
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">

        {/* Child switcher — only show if multiple children */}
        {children.length > 1 && (
          <div style={{ display:'flex', gap:8, marginBottom:'1.5rem' }}>
            {children.map(c => {
              const name = c.username.charAt(0).toUpperCase() + c.username.slice(1)
              const sel  = selChild?.user_id === c.user_id
              return (
                <button key={c.user_id} onClick={() => switchChild(c)} style={{
                  background: sel ? '#00f5ff22' : '#12122a',
                  border: `2px solid ${sel ? '#00f5ff' : '#1e1e4a'}`,
                  borderRadius: 10, padding: '0.6rem 1.2rem',
                  cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <span style={{ fontSize: 20 }}>🧑‍🎓</span>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color: sel ? '#00f5ff' : '#e0e0ff', fontSize:15 }}>{name}</div>
                    <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a' }}>Lv {c.level} · {c.xp} XP</div>
                  </div>
                </button>
              )
            })}
          </div>
        )}

        {/* Child hero card */}
        <div style={{
          background:'linear-gradient(135deg,#12122a,#1a1a3a)',
          border:'1px solid #00f5ff44', borderRadius:16, padding:'1.75rem',
          marginBottom:'1.5rem', boxShadow:'0 0 30px rgba(0,245,255,0.05)',
        }}>
          <div style={{ display:'flex', alignItems:'center', gap:16, marginBottom:'1.5rem' }}>
            <div style={{ width:64, height:64, background:'#00f5ff11', border:'2px solid #00f5ff44', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:32 }}>🧑‍🎓</div>
            <div style={{ flex:1 }}>
              <div style={{ fontFamily:'"Press Start 2P"', fontSize:10, color:'#00f5ff', textShadow:'0 0 8px #00f5ff', marginBottom:4 }}>LEVEL {child.level}</div>
              <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ffd700', fontSize:22 }}>{displayName}</div>
              <div style={{ color:'#5a5a8a', fontSize:13 }}>{child.level_title} · {child.xp.toLocaleString()} XP total</div>
            </div>
            {isAtRisk && (
              <div style={{ background:'#ff8c0011', border:'2px solid #ff8c0088', borderRadius:10, padding:'0.75rem 1rem', textAlign:'center' }}>
                <div style={{ fontSize:28 }}>🔥</div>
                <div style={{ fontFamily:'"Press Start 2P"', fontSize:7, color:'#ff8c00', marginTop:4 }}>STREAK AT RISK</div>
              </div>
            )}
            {child.streak_status === 'today' && (
              <div style={{ background:'#39ff1411', border:'2px solid #39ff1444', borderRadius:10, padding:'0.75rem 1rem', textAlign:'center' }}>
                <div style={{ fontSize:28 }}>✅</div>
                <div style={{ fontFamily:'"Press Start 2P"', fontSize:7, color:'#39ff14', marginTop:4 }}>ACTIVE TODAY</div>
              </div>
            )}
          </div>

          {/* XP bar */}
          <div style={{ marginBottom:'1.25rem' }}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
              <span style={{ fontSize:12, color:'#5a5a8a' }}>Progress to Level {child.level + 1}</span>
              <span style={{ fontSize:12, color:'#00f5ff' }}>{child.xp_in_level} / {child.xp_needed} XP</span>
            </div>
            <div style={{ background:'#1e1e4a', borderRadius:20, height:12, overflow:'hidden', border:'1px solid #2a2a5a' }}>
              <div style={{ width:`${xpPct}%`, height:'100%', background:'linear-gradient(90deg,#00f5ff,#bf5fff)', borderRadius:20, transition:'width 0.8s ease' }} />
            </div>
          </div>

          {/* Stats */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
            {[
              { icon:'🔥', label:'Streak',      value:`${child.streak} days`, color:'#ff8c00' },
              { icon:'🪙', label:'Coins',        value:child.coins,            color:'#ffd700' },
              { icon:'🏅', label:'Badges',       value:child.badge_count,      color:'#bf5fff' },
              { icon:'📅', label:'Last Active',  value: child.last_date
                  ? new Date(child.last_date).toLocaleDateString('en-GB',{day:'numeric',month:'short'})
                  : 'Never', color:'#00f5ff' },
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
        <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#ffd700', marginBottom:12 }}>📊 THIS WEEK</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:10, marginBottom:'1.5rem' }}>
          {[
            { label:'Reading',  value:weekReading.length, icon:'📖', color:'#bf5fff' },
            { label:'Writing',  value:weekWriting.length, icon:'✍️',  color:'#bf5fff' },
            { label:'Maths',    value:weekMaths.length,   icon:'➗',  color:'#ffd700' },
            { label:'Science',  value:weekScience.length, icon:'🔬', color:'#00f5ff' },
            { label:'XP',       value:weekXP,             icon:'⚡', color:'#39ff14' },
          ].map(s => (
            <div key={s.label} className="arcade-card" style={{ padding:'0.9rem', textAlign:'center' }}>
              <div style={{ fontSize:20, marginBottom:4 }}>{s.icon}</div>
              <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:s.color, fontSize:20 }}>{histLoading ? '…' : s.value}</div>
              <div style={{ fontSize:10, color:'#3a3a6a' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Badges */}
        {child.badges.length > 0 && (
          <>
            <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#bf5fff', marginBottom:12 }}>🏅 BADGES EARNED</div>
            <div className="arcade-card" style={{ padding:'1rem 1.25rem', marginBottom:'1.5rem' }}>
              <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
                {child.badges.map((bid: string) => {
                  const b = child.all_badges.find((x: BadgeDef) => x.id === bid)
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
        <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#00f5ff', marginBottom:12 }}>📋 RECENT ACTIVITY</div>
        <div className="arcade-card" style={{ padding:'1.25rem', marginBottom:'1.5rem' }}>
          {histLoading ? (
            <div style={{ color:'#3a3a6a', fontSize:13, textAlign:'center', padding:'1rem', fontFamily:'"Exo 2"' }}>Loading…</div>
          ) : recentActivity.length === 0 ? (
            <div style={{ color:'#3a3a6a', fontSize:13, textAlign:'center', padding:'1rem', fontFamily:'"Exo 2"' }}>No activity yet</div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {recentActivity.map((a: any, i: number) => (
                <div key={i} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0.5rem 0.75rem', background:'#0a0a1a', borderRadius:8, border:'1px solid #1e1e4a' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    <span style={{ fontSize:16 }}>{a.subject==='english'?'📖':a.subject==='maths'?'➗':a.subject==='science'?'🔬':'⚡'}</span>
                    <div>
                      <div style={{ color:'#c8c8e8', fontSize:13, fontFamily:'"Exo 2"', textTransform:'capitalize' }}>{a.subject} — {a.activity.replace(/_/g,' ')}</div>
                      {a.detail && <div style={{ color:'#3a3a6a', fontSize:11, fontFamily:'"Exo 2"' }}>{a.detail}</div>}
                    </div>
                  </div>
                  <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                    {a.xp_earned > 0 && <span style={{ color:'#00f5ff', fontFamily:'"Rajdhani"', fontWeight:700, fontSize:14 }}>+{a.xp_earned} XP</span>}
                    <span style={{ color:'#3a3a6a', fontSize:11, fontFamily:'"Exo 2"' }}>
                      {new Date(a.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* View full history */}
        <button className="btn btn-cyan" style={{ width:'100%', padding:'0.75rem' }}
          onClick={() => navigate('/parent/history')}>
          📊 View Full History →
        </button>
      </div>
    </div>
  )
}
