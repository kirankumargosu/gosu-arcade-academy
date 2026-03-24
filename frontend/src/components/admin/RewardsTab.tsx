import { useEffect, useState } from 'react'
import axios from 'axios'

interface AdminUser {
  id:       number
  username: string
  role:     string
  xp:       number
  level:    number
}

interface BadgeDef {
  id:      string
  icon:    string
  subject: string
  label:   string
  desc:    string
}

interface HistoryEntry {
  id:          number
  to_user:     string
  from_admin:  string
  xp:          number
  coins:       number
  badge_id:    string | null
  message:     string | null
  seen:        number
  created_at:  string
}

interface Props {
  allUsers:  AdminUser[]
  allBadges: BadgeDef[]
}

export default function RewardsTab({ allUsers, allBadges }: Props) {
  const [selUser,   setSelUser]   = useState<number | null>(null)
  const [xp,        setXp]        = useState(0)
  const [coins,     setCoins]     = useState(0)
  const [badgeId,   setBadgeId]   = useState('')
  const [message,   setMessage]   = useState('')
  const [saving,    setSaving]    = useState(false)
  const [history,   setHistory]   = useState<HistoryEntry[]>([])
  const [error,     setError]     = useState('')
  const [success,   setSuccess]   = useState('')

  useEffect(() => { fetchHistory() }, [])

  async function fetchHistory() {
    try {
      const res = await axios.get('/api/rewards/history')
      setHistory(res.data.history)
    } catch {}
  }

  function flash(msg: string, isError = false) {
    if (isError) { setError(msg); setTimeout(() => setError(''), 4000) }
    else         { setSuccess(msg); setTimeout(() => setSuccess(''), 3000) }
  }

  async function handleGrant() {
    if (!selUser) return flash('Select a student first', true)
    if (xp === 0 && coins === 0 && !badgeId) return flash('Add XP, coins or a badge', true)
    setSaving(true)
    try {
      await axios.post('/api/rewards/grant', {
        user_id:  selUser,
        xp:       xp,
        coins:    coins,
        badge_id: badgeId || null,
        message:  message.trim() || null,
      })
      const u = allUsers.find(u => u.id === selUser)
      flash(`Reward sent to ${u?.username ? u.username.charAt(0).toUpperCase() + u.username.slice(1) : 'student'}! 🎉`)
      setXp(0); setCoins(0); setBadgeId(''); setMessage('')
      fetchHistory()
    } catch (e: any) {
      flash(e?.response?.data?.detail || 'Failed to send reward', true)
    } finally { setSaving(false) }
  }

  const inputStyle: React.CSSProperties = {
    background: '#0a0a1a', border: '1px solid #1e1e4a', borderRadius: 8,
    color: '#e0e0ff', fontFamily: '"Exo 2"', fontSize: 14,
    padding: '0.6rem 0.9rem', outline: 'none', width: '100%',
    boxSizing: 'border-box',
  }

  const badgesBySubject: Record<string, BadgeDef[]> = {}
  allBadges.forEach(b => {
    if (!badgesBySubject[b.subject]) badgesBySubject[b.subject] = []
    badgesBySubject[b.subject].push(b)
  })

  const SUBJECT_COLORS: Record<string, string> = {
    english: '#bf5fff', maths: '#ffd700', global: '#00f5ff'
  }

  return (
    <div>
      <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#39ff14', marginBottom: 16 }}>
        🎁 GRANT REWARDS
      </div>

      {error   && <div style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:8, padding:'0.6rem 1rem', color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>⚠️ {error}</div>}
      {success && <div style={{ background:'#39ff1411', border:'1px solid #39ff1444', borderRadius:8, padding:'0.6rem 1rem', color:'#39ff14', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>✅ {success}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: '1.5rem' }}>
        {/* Left: student + amounts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Student picker */}
          <div>
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>
              Select Student *
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {allUsers.map(u => (
                <button key={u.id} onClick={() => setSelUser(u.id)} style={{
                  background: selUser === u.id ? '#39ff1422' : '#0a0a1a',
                  border: `1px solid ${selUser === u.id ? '#39ff14' : '#1e1e4a'}`,
                  borderRadius: 8, padding: '0.6rem 0.9rem',
                  color: selUser === u.id ? '#39ff14' : '#8888aa',
                  cursor: 'pointer', fontFamily: '"Exo 2"',
                  fontWeight: 700, fontSize: 14, textAlign: 'left',
                  transition: 'all 0.15s',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                  <span>
                    {selUser === u.id ? '✓ ' : ''}
                    {u.username.charAt(0).toUpperCase() + u.username.slice(1)}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 400, color: '#3a3a6a' }}>
                    Lv {u.level} · {u.xp.toLocaleString()} XP
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* XP */}
          <div>
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>
              ⚡ XP to Grant
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {[5, 10, 20, 50, 100].map(v => (
                <button key={v} onClick={() => setXp(v)}
                  style={{
                    background: xp === v ? '#00f5ff22' : '#0a0a1a',
                    border: `1px solid ${xp === v ? '#00f5ff' : '#1e1e4a'}`,
                    borderRadius: 6, padding: '0.35rem 0.8rem',
                    color: xp === v ? '#00f5ff' : '#5a5a8a',
                    cursor: 'pointer', fontFamily: '"Exo 2"', fontWeight: 700, fontSize: 13,
                    transition: 'all 0.15s',
                  }}>
                  +{v}
                </button>
              ))}
              <button onClick={() => setXp(0)}
                style={{
                  background: xp === 0 ? '#3a3a6a22' : 'transparent',
                  border: '1px solid #1e1e4a', borderRadius: 6,
                  padding: '0.35rem 0.8rem', color: '#3a3a6a',
                  cursor: 'pointer', fontFamily: '"Exo 2"', fontSize: 13,
                }}>
                None
              </button>
            </div>
            <input type="number" min={0} value={xp}
              onChange={e => setXp(Math.max(0, parseInt(e.target.value) || 0))}
              style={inputStyle} placeholder="Or type custom amount"
              onFocus={e => e.target.style.borderColor = '#00f5ff'}
              onBlur={e => e.target.style.borderColor = '#1e1e4a'}
            />
          </div>

          {/* Coins */}
          <div>
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>
              🪙 Coins to Grant
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {[5, 10, 25, 50].map(v => (
                <button key={v} onClick={() => setCoins(v)}
                  style={{
                    background: coins === v ? '#ffd70022' : '#0a0a1a',
                    border: `1px solid ${coins === v ? '#ffd700' : '#1e1e4a'}`,
                    borderRadius: 6, padding: '0.35rem 0.8rem',
                    color: coins === v ? '#ffd700' : '#5a5a8a',
                    cursor: 'pointer', fontFamily: '"Exo 2"', fontWeight: 700, fontSize: 13,
                    transition: 'all 0.15s',
                  }}>
                  +{v}
                </button>
              ))}
              <button onClick={() => setCoins(0)}
                style={{
                  background: 'transparent', border: '1px solid #1e1e4a',
                  borderRadius: 6, padding: '0.35rem 0.8rem', color: '#3a3a6a',
                  cursor: 'pointer', fontFamily: '"Exo 2"', fontSize: 13,
                }}>
                None
              </button>
            </div>
            <input type="number" min={0} value={coins}
              onChange={e => setCoins(Math.max(0, parseInt(e.target.value) || 0))}
              style={inputStyle} placeholder="Or type custom amount"
              onFocus={e => e.target.style.borderColor = '#ffd700'}
              onBlur={e => e.target.style.borderColor = '#1e1e4a'}
            />
          </div>

          {/* Personal message */}
          <div>
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>
              💬 Personal Message <span style={{ color:'#3a3a6a' }}>(optional)</span>
            </div>
            <textarea rows={2} value={message} onChange={e => setMessage(e.target.value)}
              style={{ ...inputStyle, resize: 'vertical' } as React.CSSProperties}
              placeholder="e.g. Great effort on your science worksheet this week!"
              onFocus={e => e.target.style.borderColor = '#39ff14'}
              onBlur={e => e.target.style.borderColor = '#1e1e4a'}
            />
          </div>
        </div>

        {/* Right: badge picker */}
        <div>
          <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>
            🏅 Grant a Badge <span style={{ color:'#3a3a6a' }}>(optional)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {Object.entries(badgesBySubject).map(([subject, badges]) => {
              const sc = SUBJECT_COLORS[subject] || '#00f5ff'
              return (
                <div key={subject}>
                  <div style={{ fontFamily:'"Exo 2"', fontSize:11, fontWeight:700, color:sc, textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>
                    {subject}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                    {badges.map(b => (
                      <button key={b.id} onClick={() => setBadgeId(badgeId === b.id ? '' : b.id)}
                        title={b.desc}
                        style={{
                          background: badgeId === b.id ? `${sc}22` : '#0a0a1a',
                          border: `1px solid ${badgeId === b.id ? sc : '#1e1e4a'}`,
                          borderRadius: 8, padding: '0.5rem',
                          cursor: 'pointer', transition: 'all 0.15s',
                          display: 'flex', alignItems: 'center', gap: 6,
                        }}>
                        <span style={{ fontSize: 18 }}>{b.icon}</span>
                        <span style={{ fontFamily:'"Exo 2"', fontSize:11, fontWeight:700, color: badgeId === b.id ? sc : '#5a5a8a', textAlign:'left', lineHeight:1.3 }}>
                          {b.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
          {badgeId && (
            <button onClick={() => setBadgeId('')} style={{
              marginTop: 8, background: 'transparent', border: '1px solid #1e1e4a',
              borderRadius: 6, padding: '0.3rem 0.7rem', color: '#3a3a6a',
              cursor: 'pointer', fontFamily: '"Exo 2"', fontSize: 12,
            }}>
              ✕ Clear badge selection
            </button>
          )}
        </div>
      </div>

      {/* Summary + Send button */}
      {(xp > 0 || coins > 0 || badgeId) && selUser && (
        <div style={{
          background: '#39ff1411', border: '1px solid #39ff1444',
          borderRadius: 10, padding: '0.9rem 1.1rem', marginBottom: '1rem',
          fontFamily: '"Exo 2"', fontSize: 13, color: '#c8c8e8',
        }}>
          <strong style={{ color: '#39ff14' }}>Sending to {allUsers.find(u => u.id === selUser)?.username.charAt(0).toUpperCase()}{allUsers.find(u => u.id === selUser)?.username.slice(1)}:</strong>
          {' '}
          {xp > 0 && <span className="neon-cyan">+{xp} XP </span>}
          {coins > 0 && <span className="neon-yellow">+{coins} 🪙 </span>}
          {badgeId && <span style={{ color: '#bf5fff' }}>{allBadges.find(b => b.id === badgeId)?.icon} {allBadges.find(b => b.id === badgeId)?.label} </span>}
          {message && <span style={{ color: '#5a5a8a' }}>· "{message}"</span>}
        </div>
      )}

      <button className="btn btn-solid-green" disabled={saving || !selUser || (xp === 0 && coins === 0 && !badgeId)}
        onClick={handleGrant}
        style={{ background: '#39ff14', color: '#0a0a1a' }}>
        {saving ? 'Sending…' : '🎁 Send Reward'}
      </button>

      {/* History */}
      {history.length > 0 && (
        <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid #1e1e4a' }}>
          <div style={{ fontFamily:'"Press Start 2P"', fontSize:8, color:'#3a3a6a', marginBottom:12 }}>
            RECENT REWARDS SENT
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {history.slice(0, 10).map(h => (
              <div key={h.id} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '0.5rem 0.75rem', background: '#0a0a1a',
                borderRadius: 8, border: '1px solid #1e1e4a',
              }}>
                <span style={{ fontSize: 18 }}>🎁</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily:'"Exo 2"', fontWeight:700, fontSize:13, color:'#c8c8e8' }}>
                    → {h.to_user.charAt(0).toUpperCase() + h.to_user.slice(1)}
                    {h.xp > 0    && <span className="neon-cyan"> +{h.xp} XP</span>}
                    {h.coins > 0 && <span className="neon-yellow"> +{h.coins} 🪙</span>}
                    {h.badge_id  && <span style={{ color:'#bf5fff' }}> 🏅 {h.badge_id}</span>}
                  </div>
                  {h.message && <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', marginTop:2 }}>"{h.message}"</div>}
                </div>
                <div style={{ fontFamily:'"Exo 2"', fontSize:10, color:'#3a3a6a', whiteSpace:'nowrap' }}>
                  {new Date(h.created_at).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}
                  {' · '}{h.seen ? '✓ seen' : '⏳ pending'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
