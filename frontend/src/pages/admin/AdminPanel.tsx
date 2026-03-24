import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { useProgress } from '../../hooks/useProgress'
import TasksTab from '../../components/admin/TasksTab'
import ScienceScheduleTab from '../../components/admin/ScienceScheduleTab'
import RewardsTab from '../../components/admin/RewardsTab'
import ParentLinkTab from '../../components/admin/ParentLinkTab'

interface AdminUser {
  id:         number
  username:   string
  email:      string
  role:       string
  created_at: string
  last_login: string | null
  xp:         number
  level:      number
  streak:     number
  coins:      number
}

interface Stats {
  total_users: number
  total_admins: number
  total_users_role: number
  total_guests: number
  reading_sessions_completed: number
  writing_sessions_completed: number
  maths_sessions_completed: number
  total_xp_awarded: number
}

interface ThemeData {
  english: { current: string; is_override: boolean; all_themes: string[] }
  maths:   { current: string; is_override: boolean; all_topics: string[] }
  week:    number
}

const ROLE_COLORS: Record<string, string> = {
  admin:  '#ff2d78',
  user:   '#39ff14',
  parent: '#bf5fff',
  guest:  '#3a3a6a',
}

const ROLE_OPTIONS = ['guest', 'user', 'parent', 'admin']

type Tab = 'users' | 'themes' | 'tasks' | 'science' | 'rewards' | 'parents'

export default function AdminPanel() {
  const { user }     = useAuth()
  const { progress } = useProgress()
  const navigate   = useNavigate()
  const [tab, setTab]         = useState<Tab>('users')
  const [users, setUsers]     = useState<AdminUser[]>([])
  const [stats, setStats]     = useState<Stats | null>(null)
  const [themes, setThemes]   = useState<ThemeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving,  setSaving]  = useState<number | null>(null)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState('')

  // Theme editing state
  const [editEnglish, setEditEnglish] = useState('')
  const [editMaths,   setEditMaths]   = useState('')
  const [savingTheme, setSavingTheme] = useState(false)

  useEffect(() => {
    if (user?.role !== 'admin') { navigate('/'); return }
    fetchAll()
  }, [user])

  async function fetchAll() {
    setLoading(true)
    try {
      const [uRes, sRes, tRes] = await Promise.all([
        axios.get('/api/admin/users'),
        axios.get('/api/admin/stats'),
        axios.get('/api/weekly/admin/themes'),
      ])
      setUsers(uRes.data.users)
      setStats(sRes.data)
      setThemes(tRes.data)
      setEditEnglish(tRes.data.english.current)
      setEditMaths(tRes.data.maths.current)
    } catch { setError('Failed to load admin data') }
    finally { setLoading(false) }
  }

  function flash(msg: string, isError = false) {
    if (isError) { setError(msg); setTimeout(() => setError(''), 4000) }
    else         { setSuccess(msg); setTimeout(() => setSuccess(''), 3000) }
  }

  async function changeRole(userId: number, newRole: string) {
    setSaving(userId)
    try {
      await axios.patch(`/api/admin/users/${userId}/role`, { role: newRole })
      setUsers(u => u.map(x => x.id === userId ? { ...x, role: newRole } : x))
      flash('Role updated')
    } catch (err: any) {
      flash(err?.response?.data?.detail || 'Failed to update role', true)
    } finally { setSaving(null) }
  }

  async function deleteUser(userId: number, username: string) {
    if (!window.confirm(`Delete user "${username}"? This cannot be undone.`)) return
    try {
      await axios.delete(`/api/admin/users/${userId}`)
      setUsers(u => u.filter(x => x.id !== userId))
      flash(`User "${username}" deleted`)
    } catch (err: any) {
      flash(err?.response?.data?.detail || 'Failed to delete user', true)
    }
  }

  async function saveEnglishTheme(value: string | null) {
    setSavingTheme(true)
    try {
      await axios.post('/api/weekly/admin/themes/english', { value })
      setThemes(t => t ? { ...t, english: { ...t.english, current: value ?? t.english.current, is_override: value !== null } } : t)
      flash(value ? `English theme set to "${value}"` : 'English theme reset to auto-rotation')
    } catch { flash('Failed to update theme', true) }
    finally { setSavingTheme(false) }
  }

  async function saveMathsTopic(value: string | null) {
    setSavingTheme(true)
    try {
      await axios.post('/api/weekly/admin/themes/maths', { value })
      setThemes(t => t ? { ...t, maths: { ...t.maths, current: value ?? t.maths.current, is_override: value !== null } } : t)
      flash(value ? `Maths boss topic set to "${value}"` : 'Maths boss topic reset to auto-rotation')
    } catch { flash('Failed to update topic', true) }
    finally { setSavingTheme(false) }
  }

  const sectionTitle = (color: string, text: string) => (
    <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color, marginBottom: 16 }}>{text}</div>
  )

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <div style={{ fontFamily: '"Press Start 2P"', fontSize: 11, color: '#ff2d78', textShadow: '0 0 10px #ff2d78', marginBottom: 6 }}>
            ⚙️ ADMIN PANEL
          </div>
          <div style={{ color: '#5a5a8a', fontFamily: '"Exo 2"', fontSize: 14 }}>Week {themes?.week}</div>
        </div>
        <button className="btn btn-cyan" onClick={() => navigate('/')}>← Back to Academy</button>
      </div>

      {/* Stats */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: '1.5rem' }}>
          {[
            { label: 'Total Users',   value: stats.total_users,             icon: '👥', color: '#00f5ff' },
            { label: 'Active Users',  value: stats.total_users_role,        icon: '✅', color: '#39ff14' },
            { label: 'Guests',        value: stats.total_guests,            icon: '👤', color: '#3a3a6a' },
            { label: 'Total XP',      value: stats.total_xp_awarded.toLocaleString(), icon: '⚡', color: '#ffd700' },
            { label: 'Reading Done',  value: stats.reading_sessions_completed,  icon: '📖', color: '#bf5fff' },
            { label: 'Writing Done',  value: stats.writing_sessions_completed,  icon: '✍️',  color: '#bf5fff' },
            { label: 'Maths Done',    value: stats.maths_sessions_completed,    icon: '➗', color: '#ffd700' },
            { label: 'Admins',        value: stats.total_admins,                icon: '👑', color: '#ff2d78' },
          ].map(s => (
            <div key={s.label} className="arcade-card" style={{ padding: '0.9rem', textAlign: 'center' }}>
              <div style={{ fontSize: 20, marginBottom: 4 }}>{s.icon}</div>
              <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: s.color, fontSize: 20 }}>{s.value}</div>
              <div style={{ fontFamily: '"Exo 2"', color: '#3a3a6a', fontSize: 11 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:8,
          padding:'0.65rem 1rem', color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>
          ⚠️ {error}
        </div>
      )}
      {success && (
        <div style={{ background:'#39ff1411', border:'1px solid #39ff1444', borderRadius:8,
          padding:'0.65rem 1rem', color:'#39ff14', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>
          ✅ {success}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: '1.25rem', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 4 }}>
        {([['users', '👥 Users'], ['themes', '🎨 Themes'], ['tasks', '📋 Tasks'], ['science', '🔬 Science'], ['rewards', '🎁 Rewards'], ['parents', '👁 Parents']] as [Tab, string][]).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} style={{
            background: tab === t ? '#00f5ff22' : 'transparent',
            border: `1px solid ${tab === t ? '#00f5ff' : '#1e1e4a'}`,
            borderRadius: 8, padding: '0.5rem 1rem',
            color: tab === t ? '#00f5ff' : '#5a5a8a',
            cursor: 'pointer', fontFamily: '"Exo 2"',
            fontWeight: 700, fontSize: 12, textTransform: 'uppercase',
            flexShrink: 0, whiteSpace: 'nowrap',
          }}>
            {label}
          </button>
        ))}
      </div>

      {/* ── USERS TAB ── */}
      {tab === 'users' && (
        <div className="arcade-card" style={{ padding: '1.5rem' }}>
          {sectionTitle('#00f5ff', 'USER MANAGEMENT')}
          {loading ? (
            <div style={{ color: '#3a3a6a', fontFamily: '"Exo 2"', padding: '2rem', textAlign: 'center' }}>Loading…</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {users.map(u => (
                <div key={u.id} style={{
                  background: '#0a0a1a',
                  border: `1px solid ${ROLE_COLORS[u.role]}33`,
                  borderRadius: 10,
                  padding: '0.9rem 1rem',
                  opacity: saving === u.id ? 0.5 : 1,
                  transition: 'opacity 0.2s',
                }}>
                  {/* Top row: name + role selector */}
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:8, marginBottom:8 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      {u.id === user?.id && <span>👑</span>}
                      <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#e0e0ff', fontSize:17 }}>
                        {u.username.charAt(0).toUpperCase() + u.username.slice(1)}
                      </span>
                    </div>
                    <select value={u.role} disabled={u.id === user?.id || saving === u.id}
                      onChange={e => changeRole(u.id, e.target.value)}
                      style={{
                        background:`${ROLE_COLORS[u.role]}22`, border:`1px solid ${ROLE_COLORS[u.role]}66`,
                        borderRadius:6, color:ROLE_COLORS[u.role], fontFamily:'"Exo 2"', fontWeight:700,
                        fontSize:12, padding:'0.3rem 0.6rem',
                        cursor: u.id === user?.id ? 'not-allowed' : 'pointer', outline:'none',
                      }}>
                      {ROLE_OPTIONS.map(r => (
                        <option key={r} value={r} style={{ background:'#12122a', color:'#e0e0ff' }}>{r.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>

                  {/* Middle row: stats */}
                  <div style={{ display:'flex', gap:16, marginBottom:8, flexWrap:'wrap' }}>
                    <span style={{ fontFamily:'"Rajdhani"', color:'#ffd700', fontSize:13 }}>⭐ Lv {u.level}</span>
                    <span style={{ fontFamily:'"Rajdhani"', color:'#00f5ff', fontSize:13 }}>⚡ {u.xp.toLocaleString()} XP</span>
                    <span style={{ fontFamily:'"Rajdhani"', color:'#ff8c00', fontSize:13 }}>🔥 {u.streak} days</span>
                    <span style={{ fontFamily:'"Exo 2"', color:'#3a3a6a', fontSize:12 }}>
                      {u.last_login ? new Date(u.last_login).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'2-digit'}) : 'Never logged in'}
                    </span>
                  </div>

                  {/* Bottom row: actions */}
                  <div style={{ display:'flex', gap:8 }}>
                    <button onClick={() => navigate(`/admin/student/${u.id}`)} style={{
                      background:'#00f5ff11', border:'1px solid #00f5ff44', borderRadius:6,
                      color:'#00f5ff', fontSize:12, padding:'0.35rem 0.8rem',
                      cursor:'pointer', fontFamily:'"Exo 2"', flex:1,
                    }}>
                      👁 Monitor
                    </button>
                    {u.id !== user?.id && (
                      <button onClick={() => deleteUser(u.id, u.username)} style={{
                        background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:6,
                        color:'#ff2d78', fontSize:12, padding:'0.35rem 0.8rem',
                        cursor:'pointer', fontFamily:'"Exo 2"',
                      }}>
                        🗑 Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Role legend */}
          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #1e1e4a',
            display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            {[
              { role:'admin', icon:'👑', desc:'Full access + Admin Panel' },
              { role:'user',  icon:'🎮', desc:'All subjects, full gamification' },
              { role:'guest', icon:'👤', desc:'Registered but locked — needs promotion' },
            ].map(r => (
              <div key={r.role} style={{ display:'flex', alignItems:'center', gap:8 }}>
                <span style={{ background:`${ROLE_COLORS[r.role]}22`, border:`1px solid ${ROLE_COLORS[r.role]}66`,
                  borderRadius:6, padding:'2px 8px', color:ROLE_COLORS[r.role],
                  fontFamily:'"Exo 2"', fontWeight:700, fontSize:12 }}>{r.role.toUpperCase()}</span>
                <span style={{ color:'#5a5a8a', fontFamily:'"Exo 2"', fontSize:13 }}>{r.icon} {r.desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── THEMES TAB ── */}
      {tab === 'themes' && themes && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* English theme */}
          <div className="arcade-card" style={{ padding: '1.5rem', borderColor: '#bf5fff33' }}>
            {sectionTitle('#bf5fff', '📖 ENGLISH WEEKLY THEME')}

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
              <div style={{ fontFamily: '"Exo 2"', color: '#8888aa', fontSize: 13 }}>Current:</div>
              <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#bf5fff', fontSize: 16 }}>
                "{themes.english.current}"
              </div>
              {themes.english.is_override && (
                <span style={{ background:'#bf5fff22', border:'1px solid #bf5fff44', borderRadius:20,
                  padding:'2px 8px', color:'#bf5fff', fontSize:11, fontFamily:'"Exo 2"' }}>
                  OVERRIDE ACTIVE
                </span>
              )}
              {!themes.english.is_override && (
                <span style={{ background:'#3a3a6a22', border:'1px solid #3a3a6a44', borderRadius:20,
                  padding:'2px 8px', color:'#3a3a6a', fontSize:11, fontFamily:'"Exo 2"' }}>
                  AUTO-ROTATION
                </span>
              )}
            </div>

            <div style={{ fontFamily:'"Exo 2"', color:'#5a5a8a', fontSize:12, marginBottom:8, textTransform:'uppercase', letterSpacing:1 }}>
              Pick a theme:
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(240px, 1fr))', gap:8, marginBottom:'1rem' }}>
              {themes.english.all_themes.map(t => (
                <button key={t} onClick={() => setEditEnglish(t)} style={{
                  background: editEnglish === t ? '#bf5fff22' : '#0a0a1a',
                  border: `1px solid ${editEnglish === t ? '#bf5fff' : '#1e1e4a'}`,
                  borderRadius: 8, padding: '0.5rem 0.75rem',
                  color: editEnglish === t ? '#bf5fff' : '#6868a0',
                  cursor: 'pointer', fontFamily: '"Exo 2"', fontSize: 13,
                  textAlign: 'left', transition: 'all 0.15s',
                }}>
                  {editEnglish === t ? '✓ ' : ''}{t}
                </button>
              ))}
            </div>

            <div style={{ display:'flex', gap:10 }}>
              <button className="btn btn-solid-cyan" disabled={savingTheme || editEnglish === themes.english.current}
                onClick={() => saveEnglishTheme(editEnglish)}>
                {savingTheme ? 'Saving…' : 'Set This Theme'}
              </button>
              {themes.english.is_override && (
                <button className="btn btn-cyan" disabled={savingTheme}
                  onClick={() => { saveEnglishTheme(null); setEditEnglish(themes.english.all_themes[themes.week % themes.english.all_themes.length]) }}>
                  ↺ Reset to Auto-Rotation
                </button>
              )}
            </div>
          </div>

          {/* Maths boss topic */}
          <div className="arcade-card" style={{ padding: '1.5rem', borderColor: '#ff2d7833' }}>
            {sectionTitle('#ff2d78', '⚔️ MATHS WEEKLY BOSS TOPIC')}

            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:'1rem' }}>
              <div style={{ fontFamily:'"Exo 2"', color:'#8888aa', fontSize:13 }}>Current:</div>
              <div style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ff2d78', fontSize:16 }}>
                "{themes.maths.current}"
              </div>
              {themes.maths.is_override && (
                <span style={{ background:'#ff2d7822', border:'1px solid #ff2d7844', borderRadius:20,
                  padding:'2px 8px', color:'#ff2d78', fontSize:11, fontFamily:'"Exo 2"' }}>
                  OVERRIDE ACTIVE
                </span>
              )}
              {!themes.maths.is_override && (
                <span style={{ background:'#3a3a6a22', border:'1px solid #3a3a6a44', borderRadius:20,
                  padding:'2px 8px', color:'#3a3a6a', fontSize:11, fontFamily:'"Exo 2"' }}>
                  AUTO-ROTATION
                </span>
              )}
            </div>

            <div style={{ fontFamily:'"Exo 2"', color:'#5a5a8a', fontSize:12, marginBottom:8, textTransform:'uppercase', letterSpacing:1 }}>
              Pick a chapter:
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))', gap:8, marginBottom:'1rem' }}>
              {themes.maths.all_topics.map(t => (
                <button key={t} onClick={() => setEditMaths(t)} style={{
                  background: editMaths === t ? '#ff2d7822' : '#0a0a1a',
                  border: `1px solid ${editMaths === t ? '#ff2d78' : '#1e1e4a'}`,
                  borderRadius: 8, padding: '0.5rem 0.75rem',
                  color: editMaths === t ? '#ff2d78' : '#6868a0',
                  cursor: 'pointer', fontFamily: '"Exo 2"', fontSize: 13,
                  textAlign: 'left', transition: 'all 0.15s',
                }}>
                  {editMaths === t ? '✓ ' : ''}{t}
                </button>
              ))}
            </div>

            <div style={{ display:'flex', gap:10 }}>
              <button className="btn btn-solid-yellow" disabled={savingTheme || editMaths === themes.maths.current}
                onClick={() => saveMathsTopic(editMaths)}>
                {savingTheme ? 'Saving…' : 'Set This Topic'}
              </button>
              {themes.maths.is_override && (
                <button className="btn btn-yellow" disabled={savingTheme}
                  onClick={() => { saveMathsTopic(null); setEditMaths(themes.maths.all_topics[themes.week % themes.maths.all_topics.length]) }}>
                  ↺ Reset to Auto-Rotation
                </button>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ── TASKS TAB ── */}
      {tab === 'tasks' && (
        <TasksTab allUsers={users} />
      )}

      {/* ── SCIENCE TAB ── */}
      {tab === 'science' && (
        <div className="arcade-card" style={{ padding: '1.5rem' }}>
          <ScienceScheduleTab />
        </div>
      )}

      {/* ── REWARDS TAB ── */}
      {tab === 'rewards' && (
        <div className="arcade-card" style={{ padding: '1.5rem' }}>
          <RewardsTab allUsers={users} allBadges={progress?.all_badges || []} />
        </div>
      )}

      {/* ── PARENTS TAB ── */}
      {tab === 'parents' && (
        <div className="arcade-card" style={{ padding: '1.5rem' }}>
          <ParentLinkTab allUsers={users} />
        </div>
      )}

    </div>
  )
}