import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useProgress } from '../hooks/useProgress'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

interface LeaderEntry {
  rank:            number
  user_id:         number
  username:        string
  role:            string
  xp:              number
  level:           number
  level_title:     string
  streak:          number
  coins:           number
  badge_count:     number
  badges:          string[]
  reading_done:    number
  writing_done:    number
  maths_done:      number
  science_done:    number
  worksheets_done: number
  is_me:           boolean
}

interface LeaderData {
  leaderboard: LeaderEntry[]
  message:     string
}

const RANK_STYLES: Record<number, { icon: string; color: string; glow: string }> = {
  1: { icon: '🥇', color: '#ffd700', glow: '0 0 20px rgba(255,215,0,0.3)' },
  2: { icon: '🥈', color: '#c0c0c0', glow: '0 0 20px rgba(192,192,192,0.2)' },
  3: { icon: '🥉', color: '#cd7f32', glow: '0 0 20px rgba(205,127,50,0.2)' },
}

const BADGE_ICONS: Record<string, string> = {
  first_read:'📖', first_write:'✍️', perfect_read:'🎯',
  writer_pro:'🖊️', writer_master:'📜', first_maths:'🔢',
  maths_perfect:'💯', boss_slayer:'⚔️', deep_diver:'🔬',
  streak3:'🔥', streak7:'⚡', streak14:'🌟', streak_saver:'🛡️',
  level5:'⭐', level10:'🏆', level15:'👑', all_rounder:'🎮',
}

export default function Leaderboard() {
  const navigate        = useNavigate()
  const { progress }    = useProgress()
  const [data, setData] = useState<LeaderData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    axios.get('/api/progress/leaderboard', { headers: authHeaders() })
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:'2rem' }}>
        <button className="btn btn-cyan" onClick={() => navigate('/')}
          style={{ fontSize:12, padding:'0.4rem 0.9rem' }}>← Back</button>
        <div style={{ fontFamily:'"Press Start 2P"', fontSize:13, color:'#ffd700', textShadow:'0 0 12px #ffd700' }}>
          🏆 LEADERBOARD
        </div>
      </div>

      {/* Personal message */}
      {data?.message && (
        <div className="arcade-card" style={{ padding:'0.9rem 1.25rem', marginBottom:'1.5rem', borderColor:'#ffd70044', textAlign:'center' }}>
          <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ffd700', fontSize:16 }}>
            {data.message}
          </div>
        </div>
      )}

      {/* Cards */}
      {loading ? (
        <div style={{ textAlign:'center', padding:'3rem', color:'#3a3a6a', fontFamily:'"Exo 2"' }}>Loading…</div>
      ) : data?.leaderboard.length === 0 ? (
        <div style={{ textAlign:'center', padding:'3rem', color:'#3a3a6a', fontFamily:'"Exo 2"' }}>No players yet!</div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {data!.leaderboard.map(entry => {
            const rs = RANK_STYLES[entry.rank]
            const borderColor = entry.is_me ? '#00f5ff88' : rs ? rs.color + '44' : '#1e1e4a'
            const nameColor   = entry.is_me ? '#00f5ff' : rs ? rs.color : '#e0e0ff'

            return (
              <div key={entry.user_id} className="slide-up" style={{
                background: entry.is_me ? 'rgba(0,245,255,0.06)' : '#12122a',
                border: `1px solid ${borderColor}`,
                borderRadius: 14,
                padding: '1rem 1.1rem',
                boxShadow: entry.is_me ? '0 0 20px rgba(0,245,255,0.1)' : rs ? rs.glow : 'none',
              }}>
                {/* Top row: rank + name + XP */}
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                  {/* Rank */}
                  <div style={{ flexShrink:0, width:36, textAlign:'center' }}>
                    {rs ? (
                      <span style={{ fontSize:26 }}>{rs.icon}</span>
                    ) : (
                      <span style={{ fontFamily:'"Press Start 2P"', fontSize:9, color: entry.is_me ? '#00f5ff' : '#5a5a8a' }}>
                        #{entry.rank}
                      </span>
                    )}
                  </div>

                  {/* Name + level */}
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                      <span style={{ fontSize:14 }}>{entry.role==='admin'?'👑':'🎮'}</span>
                      <span style={{
                        fontFamily:'"Rajdhani"', fontWeight:700, fontSize:18,
                        color: nameColor,
                        textShadow: entry.is_me ? '0 0 8px #00f5ff44' : 'none',
                        whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis',
                      }}>
                        {entry.username.charAt(0).toUpperCase() + entry.username.slice(1)}
                        {entry.is_me && <span style={{ fontSize:11, color:'#00f5ff88', fontWeight:400, marginLeft:6 }}>(you)</span>}
                      </span>
                    </div>
                    <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a' }}>
                      Lv {entry.level} · {entry.level_title}
                    </div>
                  </div>

                  {/* XP — always visible, right aligned */}
                  <div style={{ flexShrink:0, textAlign:'right' }}>
                    <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color: rs ? rs.color : '#00f5ff', fontSize:20 }}>
                      {entry.xp.toLocaleString()}
                    </div>
                    <div style={{ fontFamily:'"Exo 2"', fontSize:10, color:'#3a3a6a' }}>XP</div>
                  </div>
                </div>

                {/* Bottom row: streak + coins + badges + subjects */}
                <div style={{
                  display:'flex', alignItems:'center', gap:16,
                  paddingTop:8, borderTop:'1px solid #1e1e4a',
                  flexWrap:'wrap',
                }}>
                  <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                    <span style={{ fontSize:14 }}>🔥</span>
                    <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ff8c00', fontSize:15 }}>{entry.streak}</span>
                    <span style={{ fontFamily:'"Exo 2"', fontSize:10, color:'#3a3a6a' }}>days</span>
                  </div>

                  <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                    <span style={{ fontSize:14 }}>🪙</span>
                    <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ffd700', fontSize:15 }}>{entry.coins}</span>
                  </div>

                  <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                    <span style={{ fontSize:14 }}>🏅</span>
                    <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#bf5fff', fontSize:15 }}>{entry.badge_count}</span>
                  </div>

                  {/* Recent badges */}
                  {entry.badges.length > 0 && (
                    <div style={{ display:'flex', gap:3 }}>
                      {entry.badges.map((bid, i) => (
                        <span key={i} style={{ fontSize:16 }} title={bid}>
                          {BADGE_ICONS[bid] || '🏅'}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Subject dots — push to right */}
                  <div style={{ display:'flex', gap:5, marginLeft:'auto' }}>
                    {[
                      { icon:'📖', done: entry.reading_done + entry.writing_done, color:'#bf5fff' },
                      { icon:'➗', done: entry.maths_done,   color:'#ffd700' },
                      { icon:'🔬', done: entry.science_done + entry.worksheets_done, color:'#00f5ff' },
                    ].map(s => (
                      <div key={s.icon} title={`${s.done} sessions`} style={{
                        width:22, height:22, borderRadius:'50%',
                        background: s.done > 0 ? `${s.color}33` : '#1e1e4a',
                        border: `1px solid ${s.done > 0 ? s.color : '#2a2a5a'}`,
                        display:'flex', alignItems:'center', justifyContent:'center',
                        fontSize:11,
                        boxShadow: s.done > 0 ? `0 0 6px ${s.color}44` : 'none',
                      }}>
                        {s.icon}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Legend */}
      {data && data.leaderboard.length > 0 && (
        <div style={{
          marginTop:'1.5rem', padding:'0.9rem 1.1rem',
          background:'#12122a', borderRadius:10, border:'1px solid #1e1e4a',
          fontFamily:'"Exo 2"', fontSize:12, color:'#3a3a6a',
          display:'flex', flexDirection:'column', gap:4,
        }}>
          <span>Sorted by XP · tiebreak by streak</span>
          <span>🟣 English  🟡 Maths  🔵 Science</span>
          <span>Badges shown: last 3 earned</span>
        </div>
      )}
    </div>
  )
}