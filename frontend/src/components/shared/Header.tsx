import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useProgress } from '../../hooks/useProgress'
import { useAuth } from '../../context/AuthContext'

const ROLE_COLORS: Record<string, string> = {
  admin: '#ff2d78',
  user:  '#39ff14',
  guest: '#3a3a6a',
}

export default function Header() {
  const { progress }     = useProgress()
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const xpPct = progress ? Math.min(100, (progress.xp_in_level / progress.xp_needed) * 100) : 0
  const rc    = user ? ROLE_COLORS[user.role] : '#3a3a6a'
  const displayName = user ? user.username.charAt(0).toUpperCase() + user.username.slice(1) : ''

  return (
    <>
      <style>{`
        @media (max-width: 640px) {
          .header-xp-bar  { display: none !important; }
          .header-buttons { display: none !important; }
          .header-hamburger { display: flex !important; }
        }
        @media (min-width: 641px) {
          .header-hamburger { display: none !important; }
        }
      `}</style>

      <header className="sticky top-0 z-50" style={{
        background: 'rgba(10,10,26,0.97)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid #1e1e4a',
      }}>
        {/* ── Main row ── */}
        <div style={{
          maxWidth: 1152, margin: '0 auto',
          padding: '0 1rem',
          height: 56,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        }}>
          {/* Logo */}
          <Link to="/" style={{ display:'flex', alignItems:'center', gap:8, textDecoration:'none', flexShrink:0 }}>
            <span style={{ fontSize:22 }}>🎮</span>
            <div>
              <div style={{ fontFamily:'"Press Start 2P"', fontSize:7, color:'#00f5ff', textShadow:'0 0 8px #00f5ff', lineHeight:1.4 }}>GOSU'S</div>
              <div style={{ fontFamily:'"Rajdhani"', fontSize:14, fontWeight:700, color:'#ffd700', textShadow:'0 0 6px #ffd700', lineHeight:1, letterSpacing:1.5 }}>ARCADE ACADEMY</div>
            </div>
          </Link>

          {/* XP bar — hidden on mobile */}
          {progress && user?.role !== 'guest' && (
            <div className="header-xp-bar" style={{ display:'flex', alignItems:'center', gap:8, flex:1, maxWidth:260 }}>
              <div style={{ fontSize:10, color:'#00f5ff', fontFamily:'"Press Start 2P"', whiteSpace:'nowrap' }}>LV {progress.level}</div>
              <div style={{ flex:1 }}>
                <div style={{ background:'#1e1e4a', borderRadius:20, height:8, overflow:'hidden', border:'1px solid #2a2a5a' }}>
                  <div style={{ width:`${xpPct}%`, height:'100%', background:'linear-gradient(90deg,#00f5ff,#bf5fff)', borderRadius:20, transition:'width 0.8s ease' }} />
                </div>
                <div style={{ fontSize:9, color:'#3a3a6a', marginTop:1, textAlign:'right' }}>{progress.xp_in_level}/{progress.xp_needed} XP</div>
              </div>
            </div>
          )}

          {/* Right side — desktop */}
          <div className="header-buttons" style={{ display:'flex', alignItems:'center', gap:8 }}>
            {progress && user?.role !== 'guest' && (
              <>
                <div style={{ display:'flex', alignItems:'center', gap:3 }}><span style={{ fontSize:14 }}>🔥</span><span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ff8c00', fontSize:14 }}>{progress.streak}</span></div>
                <div style={{ display:'flex', alignItems:'center', gap:3 }}><span style={{ fontSize:14 }}>🪙</span><span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ffd700', fontSize:14 }}>{progress.coins}</span></div>
              </>
            )}
            {user && (
              <div style={{ background:`${rc}11`, border:`1px solid ${rc}44`, borderRadius:20, padding:'3px 10px', display:'flex', alignItems:'center', gap:5 }}>
                <span style={{ fontSize:11 }}>{user.role==='admin'?'👑':user.role==='user'?'🎮':'👤'}</span>
                <span style={{ fontFamily:'"Exo 2"', fontWeight:700, fontSize:12, color:rc }}>{displayName}</span>
              </div>
            )}
            {user?.role === 'admin'  && <Link to="/admin"       className="btn btn-pink"   style={{ fontSize:11, padding:'0.3rem 0.7rem' }}>⚙️ Admin</Link>}
            {user?.role !== 'guest'  && <Link to="/leaderboard" className="btn btn-yellow" style={{ fontSize:11, padding:'0.3rem 0.7rem' }}>🏆</Link>}
            {user?.role !== 'guest'  && <Link to="/history"     className="btn btn-purple" style={{ fontSize:11, padding:'0.3rem 0.7rem' }}>📊</Link>}
            {user?.role !== 'guest'  && <Link to="/profile"     className="btn btn-cyan"   style={{ fontSize:11, padding:'0.3rem 0.7rem' }}>👤 Profile</Link>}
            <button onClick={logout} className="btn" style={{ fontSize:11, padding:'0.3rem 0.7rem', background:'transparent', border:'1px solid #1e1e4a', color:'#3a3a6a' }}>⏏</button>
          </div>

          {/* Mobile right: stats + hamburger */}
          <div className="header-hamburger" style={{ display:'none', alignItems:'center', gap:8 }}>
            {progress && user?.role !== 'guest' && (
              <>
                <div style={{ display:'flex', alignItems:'center', gap:3 }}><span style={{ fontSize:14 }}>🔥</span><span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ff8c00', fontSize:14 }}>{progress.streak}</span></div>
                <div style={{ display:'flex', alignItems:'center', gap:3 }}><span style={{ fontSize:14 }}>🪙</span><span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#ffd700', fontSize:14 }}>{progress.coins}</span></div>
              </>
            )}
            {/* Hamburger button */}
            <button
              onClick={() => setMenuOpen(o => !o)}
              style={{
                background: menuOpen ? '#1e1e4a' : 'transparent',
                border: '1px solid #1e1e4a',
                borderRadius: 8, width: 36, height: 36,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: 4,
                cursor: 'pointer',
              }}
            >
              {[0,1,2].map(i => (
                <div key={i} style={{
                  width: 16, height: 2, borderRadius: 2,
                  background: menuOpen ? '#00f5ff' : '#8888aa',
                  transition: 'all 0.2s',
                }} />
              ))}
            </button>
          </div>
        </div>

        {/* ── Mobile XP bar row ── */}
        {progress && user?.role !== 'guest' && (
          <div style={{
            display: 'none',
            padding: '0 1rem 8px',
          }}
            className="mobile-xp-row"
          >
            <style>{`@media(max-width:640px){ .mobile-xp-row { display:flex !important; align-items:center; gap:8px; } }`}</style>
            <div style={{ fontSize:9, color:'#00f5ff', fontFamily:'"Press Start 2P"', whiteSpace:'nowrap' }}>LV {progress.level}</div>
            <div style={{ flex:1 }}>
              <div style={{ background:'#1e1e4a', borderRadius:20, height:6, overflow:'hidden' }}>
                <div style={{ width:`${xpPct}%`, height:'100%', background:'linear-gradient(90deg,#00f5ff,#bf5fff)', borderRadius:20 }} />
              </div>
            </div>
            <div style={{ fontSize:9, color:'#3a3a6a', whiteSpace:'nowrap' }}>{progress.xp_in_level}/{progress.xp_needed} XP</div>
          </div>
        )}

        {/* ── Mobile dropdown menu ── */}
        {menuOpen && (
          <div style={{
            borderTop: '1px solid #1e1e4a',
            background: 'rgba(10,10,26,0.98)',
            padding: '0.75rem 1rem',
            display: 'flex', flexDirection: 'column', gap: 8,
          }}>
            {/* User pill */}
            {user && (
              <div style={{
                background:`${rc}11`, border:`1px solid ${rc}44`,
                borderRadius: 10, padding: '0.5rem 0.9rem',
                display:'flex', alignItems:'center', gap:8,
              }}>
                <span style={{ fontSize:16 }}>{user.role==='admin'?'👑':user.role==='user'?'🎮':'👤'}</span>
                <div>
                  <div style={{ fontFamily:'"Exo 2"', fontWeight:700, fontSize:14, color:rc }}>{displayName}</div>
                  <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#3a3a6a', textTransform:'uppercase', letterSpacing:1 }}>{user.role}</div>
                </div>
              </div>
            )}
            {/* Nav buttons */}
            <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
              {user?.role === 'admin' && (
                <Link to="/admin" className="btn btn-pink"
                  style={{ fontSize:13, padding:'0.5rem 1rem', flex:1, textAlign:'center', textDecoration:'none' }}
                  onClick={() => setMenuOpen(false)}>
                  ⚙️ Admin
                </Link>
              )}
              {user?.role !== 'guest' && (
                <Link to="/leaderboard" className="btn btn-yellow"
                  style={{ fontSize:13, padding:'0.5rem 1rem', flex:1, textAlign:'center', textDecoration:'none' }}
                  onClick={() => setMenuOpen(false)}>
                  🏆 Leaderboard
                </Link>
              )}
              {user?.role !== 'guest' && (
                <Link to="/profile" className="btn btn-cyan"
                  style={{ fontSize:13, padding:'0.5rem 1rem', flex:1, textAlign:'center', textDecoration:'none' }}
                  onClick={() => setMenuOpen(false)}>
                  👤 Profile
                </Link>
              )}
              <button onClick={() => { logout(); setMenuOpen(false) }}
                className="btn"
                style={{ fontSize:13, padding:'0.5rem 1rem', flex:1, background:'transparent', border:'1px solid #1e1e4a', color:'#5a5a8a' }}>
                ⏏ Logout
              </button>
            </div>
          </div>
        )}
      </header>
    </>
  )
}
