import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProgress } from '../hooks/useProgress'
import { getAllowedSubjects, getEnglishTheme, getDailyStatus, getBossStatus } from '../api'
import type { Subject } from '../types'
import axios from 'axios'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

interface Status {
  theme: string
  dailyDone: boolean
  bossDone: boolean
}

interface MyTask {
  id:          number
  title:       string
  notes:       string | null
  url:         string | null
  completed:   number
  assigned_at: string
}

// ── coin sound synthesised via Web Audio API ──────────────────────────────────
function playCoinSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()

    const play = (freq: number, start: number, duration: number, type: OscillatorType = 'sine') => {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type      = type
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, ctx.currentTime + start + duration * 0.3)
      gain.gain.setValueAtTime(0.4, ctx.currentTime + start)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration)
      osc.start(ctx.currentTime + start)
      osc.stop(ctx.currentTime + start + duration)
    }

    // Classic coin sound: two quick rising tones
    play(988,  0,     0.08)
    play(1319, 0.08,  0.18)
    play(1568, 0.15,  0.25)
  } catch { /* browsers may block audio without user gesture first */ }
}

export default function Dashboard() {
  const { progress, showReward, refresh } = useProgress()
  const navigate  = useNavigate()
  const [status, setStatus]         = useState<Status | null>(null)
  const [allowedSubjects, setAllowedSubjects] = useState<Subject[] | null>(null)
  const [subjectError, setSubjectError] = useState('')
  const [myTasks, setMyTasks]       = useState<MyTask[]>([])
  const [completing, setCompleting] = useState<number | null>(null)
  const [coinDone, setCoinDone]     = useState(false)
  const [coinAnim, setCoinAnim]     = useState(false)
  const [coinLoading, setCoinLoading] = useState(false)
  const coinRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    getAllowedSubjects()
      .then(subjects => {
        setAllowedSubjects(subjects)
        const themeRequest = subjects.includes('english')
          ? getEnglishTheme().catch(() => null)
          : Promise.resolve(null)
        const mathsRequest = subjects.includes('maths')
          ? Promise.all([getDailyStatus(), getBossStatus()]).catch(() => null)
          : Promise.resolve(null)
        Promise.all([themeRequest, mathsRequest]).then(([theme, maths]) => setStatus({
          theme: theme?.theme || "This week's theme",
          dailyDone: maths?.[0].completed_today ?? false,
          bossDone: maths?.[1].completed_this_week ?? false,
        }))
      })
      .catch(() => {
        setAllowedSubjects([])
        setSubjectError('Could not load your subject access. Please refresh to try again.')
      })

    axios.get('/api/tasks/mine', { headers: authHeaders() })
      .then(r => setMyTasks(r.data.tasks))
      .catch(() => {})

    // Check if coin already inserted today
    axios.get('/api/progress/coin/status', { headers: authHeaders() })
      .then(r => setCoinDone(r.data.inserted_today))
      .catch(() => {})
  }, [])

  async function handleCoinInsert() {
    if (coinDone || coinLoading) return
    setCoinLoading(true)
    playCoinSound()
    setCoinAnim(true)
    setTimeout(() => setCoinAnim(false), 1000)

    try {
      const res = await axios.post('/api/progress/coin/insert', {}, { headers: authHeaders() })
      if (!res.data.already_done) {
        setCoinDone(true)
        showReward(2, 0, [], false)
      } else {
        setCoinDone(true)
      }
    } catch {}
    finally { setCoinLoading(false) }
  }

  async function toggleTask(taskId: number, currentlyDone: boolean) {
    setCompleting(taskId)
    try {
      const endpoint = currentlyDone ? 'undo' : 'complete'
      const res = await axios.patch(`/api/tasks/${taskId}/${endpoint}`, {}, { headers: authHeaders() })
      setMyTasks(t => t.map(x => x.id === taskId ? { ...x, completed: currentlyDone ? 0 : 1 } : x))
      if (!currentlyDone && res.data.xp_earned) {
        showReward(res.data.xp_earned, 0, [], false)
      }
    } catch {}
    finally { setCompleting(null) }
  }

  const sortByTitle = (a: MyTask, b: MyTask) => a.title.localeCompare(b.title)
  const pendingTasks = myTasks.filter(t => !t.completed).sort(sortByTitle)
  const doneTasks    = myTasks.filter(t =>  t.completed).sort(sortByTitle)

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">

      {/* ── Coin insert banner ── */}
      <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <div style={{
          fontFamily: '"Press Start 2P"',
          fontSize: 11,
          color: '#3a3a6a',
          letterSpacing: 3,
          marginBottom: 12,
        }}>
          WELCOME BACK, SCHOLAR
        </div>

        {/* The coin button */}
        <div style={{ position: 'relative', display: 'inline-block', marginBottom: 20 }}>
          {/* Coin burst animation rings */}
          {coinAnim && (
            <>
              {[0, 1, 2].map(i => (
                <div key={i} style={{
                  position: 'absolute',
                  top: '50%', left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 20, height: 20,
                  borderRadius: '50%',
                  border: `2px solid #ffd700`,
                  animation: `coinRing 0.8s ease-out ${i * 0.15}s forwards`,
                  pointerEvents: 'none',
                }} />
              ))}
            </>
          )}

          <button
            ref={coinRef}
            onClick={handleCoinInsert}
            disabled={coinDone || coinLoading}
            style={{
              fontFamily: '"Press Start 2P"',
              fontSize: coinDone ? 13 : 15,
              color: coinDone ? '#39ff14' : '#ffd700',
              textShadow: coinDone
                ? '0 0 12px #39ff14, 0 0 30px rgba(57,255,20,0.4)'
                : '0 0 12px #ffd700, 0 0 30px rgba(255,215,0,0.5)',
              background: 'transparent',
              border: 'none',
              cursor: coinDone ? 'default' : 'pointer',
              padding: '0.5rem 1rem',
              letterSpacing: 2,
              lineHeight: 1.6,
              animation: coinDone ? 'none' : 'pulseNeon 2s ease-in-out infinite',
              transition: 'all 0.4s',
              transform: coinAnim ? 'scale(1.15)' : 'scale(1)',
              display: 'block',
            }}
          >
            {coinDone ? '✓ GAME ON! +2 XP EARNED' : '▶ INSERT COIN TO PLAY ◀'}
          </button>
        </div>

        {/* Coin animation keyframes */}
        <style>{`
          @keyframes coinRing {
            0%   { width: 20px; height: 20px; opacity: 1; border-color: #ffd700; }
            100% { width: 160px; height: 160px; opacity: 0; border-color: #ffd70000; }
          }
        `}</style>

        {/* Stats row */}
        {progress && (
          <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center', gap: 32 }}>
            <StatPill icon="⭐" label="LEVEL" value={`${progress.level} — ${progress.level_title}`} color="#ffd700" />
            <StatPill icon="🔥" label="STREAK" value={`${progress.streak} days`} color="#ff8c00" />
            <StatPill icon="🪙" label="COINS" value={progress.coins} color="#ffd700" />
          </div>
        )}
      </div>

      {/* ── Streak at risk warning ── */}
      {progress?.streak_status === 'at_risk' && progress.streak > 0 && (
        <div style={{
          background: 'linear-gradient(135deg, #1a0800, #2a1000)',
          border: '2px solid #ff8c00',
          borderRadius: 14,
          padding: '1.1rem 1.4rem',
          marginBottom: '1.5rem',
          boxShadow: '0 0 25px rgba(255,140,0,0.2)',
          animation: 'borderGlow 1.5s ease-in-out infinite',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 36, animation: 'float 1s ease-in-out infinite' }}>🔥</div>
            <div style={{ flex: 1 }}>
              <div style={{
                fontFamily: '"Press Start 2P"', fontSize: 10,
                color: '#ff8c00', textShadow: '0 0 10px #ff8c00',
                marginBottom: 6,
              }}>
                STREAK AT RISK!
              </div>
              <div style={{ fontFamily: '"Exo 2"', color: '#ffcc88', fontSize: 14, lineHeight: 1.5 }}>
                You missed yesterday! Your <strong style={{ color: '#ff8c00' }}>{progress.streak}-day streak</strong> is in danger.
                Complete any activity today to save it!
              </div>
            </div>
            <div style={{
              fontFamily: '"Press Start 2P"', fontSize: 9,
              color: '#ff2d78', textAlign: 'center', lineHeight: 1.8,
            }}>
              SAVE<br />TODAY
            </div>
          </div>
        </div>
      )}

      {/* ── Streak recovered toast context ── */}
      {progress?.streak_status === 'today' && progress.streak > 1 && (
        <style>{`/* streak ok */`}</style>
      )}

      {/* ── Arcade machines ── */}
      {subjectError && (
        <div role="alert" style={{ color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:13, marginBottom:12 }}>
          {subjectError}
        </div>
      )}
      {allowedSubjects && allowedSubjects.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 24,
          marginBottom: '2rem',
        }}>
          {allowedSubjects.includes('english') && (
            <ArcadeMachine
              emoji="📖"
              title="ENGLISH WORLD"
              subtitle="Reading & Writing"
              color="#bf5fff"
              available={true}
              lit={coinDone}
              description={status ? `This week: "${status.theme}"` : 'Loading…'}
              onClick={() => navigate('/english')}
            />
          )}
          {allowedSubjects.includes('maths') && (
            <ArcadeMachine
              emoji="➗"
              title="MATHS WORLD"
              subtitle="Challenges & Deep Dives"
              color="#ffd700"
              available={true}
              lit={coinDone}
              badge={status?.dailyDone ? '✓ Daily Done' : '⚡ Daily Ready'}
              badgeColor={status?.dailyDone ? '#39ff14' : '#ffd700'}
              description={status?.bossDone ? '⚔️ Boss cleared this week!' : '⚔️ Weekly Boss available'}
              onClick={() => navigate('/maths')}
            />
          )}
          {allowedSubjects.includes('science') && (
            <ArcadeMachine
              emoji="🔬"
              title="SCIENCE WORLD"
              subtitle="Physics · Chemistry · Biology"
              color="#00f5ff"
              available={true}
              lit={coinDone}
              description="Forces, Waves, Matter, Reactions, Organisms & more"
              onClick={() => navigate('/science')}
            />
          )}
        </div>
      )}
      {allowedSubjects?.length === 0 && !subjectError && (
        <div className="arcade-card" style={{
          padding:'1rem 1.25rem', marginBottom:'2rem', color:'#8888aa',
          fontFamily:'"Exo 2"', textAlign:'center',
        }}>
          No subjects are enabled yet. Ask your parent to select your subjects.
        </div>
      )}

      {/* ── Leaderboard banner ── */}
      <div
        onClick={() => navigate('/leaderboard')}
        className="arcade-card"
        style={{
          padding: '1rem 1.25rem', marginBottom: '1.5rem',
          borderColor: '#ffd70044', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = '#ffd700' }}
        onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = '#ffd70044' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 28 }}>🏆</span>
          <div>
            <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#ffd700', marginBottom: 3 }}>
              LEADERBOARD
            </div>
            <div style={{ fontFamily: '"Exo 2"', color: '#5a5a8a', fontSize: 12 }}>
              See how you rank against other players
            </div>
          </div>
        </div>
        <span style={{ fontFamily: '"Rajdhani"', color: '#ffd700', fontSize: 20 }}>→</span>
      </div>

      {/* ── History banner ── */}
      <div
        onClick={() => navigate('/history')}
        className="arcade-card"
        style={{
          padding: '1rem 1.25rem', marginBottom: '1.5rem',
          borderColor: '#bf5fff44', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = '#bf5fff' }}
        onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = '#bf5fff44' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 28 }}>📊</span>
          <div>
            <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#bf5fff', marginBottom: 3 }}>
              MY HISTORY
            </div>
            <div style={{ fontFamily: '"Exo 2"', color: '#5a5a8a', fontSize: 12 }}>
              Review all your sessions, scores and feedback
            </div>
          </div>
        </div>
        <span style={{ fontFamily: '"Rajdhani"', color: '#bf5fff', fontSize: 20 }}>→</span>
      </div>

      {/* ── My Tasks ── */}
      {myTasks.length > 0 && (
        <div className="arcade-card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem', borderColor: '#ffd70033' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
            <div style={{ fontFamily:'"Press Start 2P"', fontSize:8, color:'#ffd700', letterSpacing:2 }}>
              📋 MY TASKS
            </div>
            <span style={{ fontFamily:'"Exo 2"', fontSize:12, fontWeight:700,
              color: pendingTasks.length === 0 ? '#39ff14' : '#ffd700' }}>
              {pendingTasks.length === 0 ? '✓ All done!' : `${pendingTasks.length} pending`}
            </span>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {[...pendingTasks, ...doneTasks].map(task => (
              <div key={task.id} style={{
                display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:12,
                background: task.completed ? '#39ff1408' : '#0a0a1a',
                border: `1px solid ${task.completed ? '#39ff1433' : '#1e1e4a'}`,
                borderRadius:8, padding:'0.75rem 1rem',
                opacity: task.completed ? 0.6 : 1,
                transition:'all 0.3s',
              }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontFamily:'"Rajdhani"', fontWeight:700,
                    color: task.completed ? '#39ff14' : '#e0e0ff', fontSize:15,
                    marginBottom: task.notes || task.url ? 4 : 0,
                    textDecoration: task.completed ? 'line-through' : 'none' }}>
                    {task.completed ? '✓ ' : ''}{task.title}
                  </div>
                  {task.notes && (
                    <div style={{ color:'#8888aa', fontFamily:'"Exo 2"', fontSize:12, marginBottom: task.url ? 3 : 0 }}>
                      {task.notes}
                    </div>
                  )}
                  {task.url && (
                    <a href={task.url} target="_blank" rel="noreferrer"
                      style={{ color:'#00f5ff', fontFamily:'"Exo 2"', fontSize:12, textDecoration:'none' }}>
                      🔗 {task.url.length > 40 ? task.url.slice(0,40)+'…' : task.url}
                    </a>
                  )}
                </div>
                <button
                  disabled={completing === task.id}
                  onClick={() => toggleTask(task.id, !!task.completed)}
                  className={task.completed ? 'btn btn-cyan' : 'btn btn-green'}
                  style={{ fontSize:12, padding:'0.35rem 0.8rem', flexShrink:0 }}
                >
                  {completing === task.id ? '…' : task.completed ? '↩ Undo' : '✔ Mark Complete'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Recent badges ── */}
      {progress && progress.badges.length > 0 && (
        <div className="arcade-card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontFamily:'"Press Start 2P"', fontSize:8, color:'#3a3a6a', marginBottom:12, letterSpacing:2 }}>
            RECENT BADGES
          </div>
          <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
            {progress.badges.slice(-8).map(bid => {
              const b = progress.all_badges.find((x: any) => x.id === bid)
              return b ? (
                <div key={bid} title={b.desc} style={{
                  display:'flex', flexDirection:'column', alignItems:'center', gap:4, padding:'0.5rem',
                }}>
                  <span style={{ fontSize:24 }}>{b.icon}</span>
                  <span style={{ fontSize:10, color:'#5a5a8a', fontFamily:'"Exo 2"', textAlign:'center', maxWidth:64 }}>
                    {b.label}
                  </span>
                </div>
              ) : null
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function StatPill({ icon, label, value, color }: {
  icon: string; label: string; value: string | number; color: string
}) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2 }}>
      <div style={{ fontFamily:'"Press Start 2P"', fontSize:7, color:'#3a3a6a', letterSpacing:1 }}>{label}</div>
      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
        <span style={{ fontSize:18 }}>{icon}</span>
        <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, fontSize:18, color, textShadow:`0 0 8px ${color}66` }}>
          {value}
        </span>
      </div>
    </div>
  )
}

function ArcadeMachine({ emoji, title, subtitle, color, available, lit, badge, badgeColor, description, onClick }: {
  emoji: string; title: string; subtitle: string; color: string;
  available: boolean; lit: boolean; badge?: string; badgeColor?: string;
  description: string; onClick: () => void
}) {
  const [hovered, setHovered] = useState(false)
  const active = available && lit

  return (
    <div
      onClick={active ? onClick : undefined}
      onMouseEnter={() => active && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: '#12122a',
        border: `2px solid ${active ? (hovered ? color : color + '88') : '#1e1e4a'}`,
        borderRadius: 16,
        padding: '2rem 1.5rem',
        cursor: active ? 'pointer' : 'not-allowed',
        transition: 'all 0.25s',
        position: 'relative',
        opacity: available ? 1 : 0.5,
        textAlign: 'center',
        boxShadow: active && hovered ? `0 0 30px ${color}33, 0 0 60px ${color}11` : 'none',
        transform: active && hovered ? 'translateY(-4px)' : 'translateY(0)',
      }}
    >
      {/* "Insert coin first" overlay for unlit machines */}
      {available && !lit && (
        <div style={{
          position: 'absolute', inset: 0, borderRadius: 14,
          background: 'rgba(10,10,26,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 2, backdropFilter: 'blur(2px)',
        }}>
          <div style={{
            fontFamily: '"Press Start 2P"', fontSize: 7,
            color: '#3a3a6a', letterSpacing: 1, textAlign: 'center', lineHeight: 2,
          }}>
            INSERT COIN<br />FIRST
          </div>
        </div>
      )}

      {badge && (
        <div style={{
          position: 'absolute', top:12, right:12,
          background: `${badgeColor}22`, border:`1px solid ${badgeColor}66`,
          borderRadius:20, padding:'2px 8px',
          fontSize:10, color:badgeColor, fontFamily:'"Exo 2"', fontWeight:700,
        }}>
          {badge}
        </div>
      )}

      <div style={{
        width:80, height:80,
        background: active ? `${color}22` : `${color}08`,
        border: `2px solid ${active ? color + '66' : color + '22'}`,
        borderRadius:12,
        display:'flex', alignItems:'center', justifyContent:'center',
        fontSize:40, margin:'0 auto 1rem',
        boxShadow: active ? `inset 0 0 20px ${color}22, 0 0 15px ${color}22` : 'none',
        transition: 'all 0.3s',
      }}>
        {emoji}
      </div>

      <div style={{
        fontFamily: '"Press Start 2P"', fontSize: available ? 9 : 8,
        color: active ? color : available ? color + '66' : '#3a3a6a',
        textShadow: active ? `0 0 8px ${color}` : 'none',
        marginBottom:6, lineHeight:1.6,
      }}>
        {title}
      </div>

      <div style={{ fontFamily:'"Rajdhani"', fontWeight:600, color:'#8888aa', fontSize:14, marginBottom:12 }}>
        {subtitle}
      </div>

      <div style={{ fontFamily:'"Exo 2"', fontSize:12, color:'#5a5a8a', lineHeight:1.5, minHeight:36 }}>
        {description}
      </div>

      {available && lit && (
        <div style={{
          marginTop:16, fontFamily:'"Press Start 2P"', fontSize:8,
          color, animation:'pulseNeon 2s ease-in-out infinite',
        }}>
          PRESS START
        </div>
      )}
      {!available && (
        <div style={{ marginTop:16, fontFamily:'"Press Start 2P"', fontSize:8, color:'#3a3a6a' }}>
          COMING SOON
        </div>
      )}
    </div>
  )
}
