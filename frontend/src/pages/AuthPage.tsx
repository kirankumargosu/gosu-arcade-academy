import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

type Mode = 'login' | 'register'

export default function AuthPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [mode,     setMode]     = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login') {
        await login(username, password)
      } else {
        await register(username, password)
      }
      navigate('/')
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0a0a1a',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
    }}>
      {/* Background grid */}
      <div style={{
        position: 'fixed', inset: 0, zIndex: 0,
        backgroundImage: 'linear-gradient(rgba(0,245,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,245,255,0.03) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
        pointerEvents: 'none',
      }} />

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 420 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ fontSize: 52, marginBottom: 12 }}>🎮</div>
          <div style={{
            fontFamily: '"Press Start 2P"',
            fontSize: 10,
            color: '#00f5ff',
            textShadow: '0 0 10px #00f5ff',
            marginBottom: 6,
            lineHeight: 1.8,
          }}>
            GOSU'S
          </div>
          <div style={{
            fontFamily: '"Rajdhani"',
            fontSize: 28,
            fontWeight: 700,
            color: '#ffd700',
            textShadow: '0 0 12px rgba(255,215,0,0.5)',
            letterSpacing: 3,
          }}>
            ARCADE ACADEMY
          </div>
          <div style={{ color: '#3a3a6a', fontFamily: '"Exo 2"', fontSize: 13, marginTop: 6 }}>
            Your personal learning adventure
          </div>
        </div>

        {/* Card */}
        <div style={{
          background: '#12122a',
          border: '1px solid #1e1e4a',
          borderRadius: 16,
          padding: '2rem',
          boxShadow: '0 0 40px rgba(0,245,255,0.05)',
        }}>
          {/* Tab switcher */}
          <div style={{
            display: 'flex',
            background: '#0a0a1a',
            borderRadius: 10,
            padding: 4,
            marginBottom: '1.75rem',
            border: '1px solid #1e1e4a',
          }}>
            {(['login', 'register'] as Mode[]).map(m => (
              <button
                key={m}
                onClick={() => { setMode(m); setError('') }}
                style={{
                  flex: 1,
                  background: mode === m ? '#00f5ff22' : 'transparent',
                  border: mode === m ? '1px solid #00f5ff44' : '1px solid transparent',
                  borderRadius: 8,
                  padding: '0.6rem',
                  color: mode === m ? '#00f5ff' : '#3a3a6a',
                  fontFamily: '"Exo 2"',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  textTransform: 'uppercase',
                  letterSpacing: 1,
                  transition: 'all 0.2s',
                }}
              >
                {m === 'login' ? '🔑 Login' : '📝 Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit}>
            {/* Username */}
            <div style={{ marginBottom: '1rem' }}>
              <label style={{
                display: 'block', fontFamily: '"Exo 2"',
                fontSize: 11, color: '#5a5a8a',
                textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6,
              }}>
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
                autoFocus
                style={{
                  width: '100%', boxSizing: 'border-box',
                  background: '#0a0a1a',
                  border: '1px solid #1e1e4a',
                  borderRadius: 8,
                  color: '#e0e0ff',
                  fontFamily: '"Exo 2"',
                  fontSize: 15,
                  padding: '0.75rem 1rem',
                  outline: 'none',
                  transition: 'border-color 0.2s',
                }}
                onFocus={e => e.target.style.borderColor = '#00f5ff'}
                onBlur={e => e.target.style.borderColor = '#1e1e4a'}
              />
            </div>

            {/* Password */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                display: 'block', fontFamily: '"Exo 2"',
                fontSize: 11, color: '#5a5a8a',
                textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6,
              }}>
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                style={{
                  width: '100%', boxSizing: 'border-box',
                  background: '#0a0a1a',
                  border: '1px solid #1e1e4a',
                  borderRadius: 8,
                  color: '#e0e0ff',
                  fontFamily: '"Exo 2"',
                  fontSize: 15,
                  padding: '0.75rem 1rem',
                  outline: 'none',
                  transition: 'border-color 0.2s',
                }}
                onFocus={e => e.target.style.borderColor = '#00f5ff'}
                onBlur={e => e.target.style.borderColor = '#1e1e4a'}
              />
            </div>

            {/* Error */}
            {error && (
              <div style={{
                background: '#ff2d7811',
                border: '1px solid #ff2d7844',
                borderRadius: 8,
                padding: '0.65rem 0.9rem',
                color: '#ff2d78',
                fontFamily: '"Exo 2"',
                fontSize: 13,
                marginBottom: '1rem',
              }}>
                ⚠️ {error}
              </div>
            )}

            {/* First user note */}
            {/* {mode === 'register' && (
              <div style={{
                background: '#ffd70011',
                border: '1px solid #ffd70033',
                borderRadius: 8,
                padding: '0.6rem 0.9rem',
                color: '#ffd700',
                fontFamily: '"Exo 2"',
                fontSize: 12,
                marginBottom: '1rem',
              }}>
                💡 The first person to register becomes the Admin automatically.
              </div>
            )} */}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                background: loading ? '#1e1e4a' : 'linear-gradient(135deg, #00f5ff, #bf5fff)',
                border: 'none',
                borderRadius: 10,
                padding: '0.9rem',
                color: loading ? '#3a3a6a' : '#0a0a1a',
                fontFamily: '"Exo 2"',
                fontWeight: 700,
                fontSize: 15,
                cursor: loading ? 'not-allowed' : 'pointer',
                letterSpacing: 1,
                transition: 'all 0.2s',
                boxShadow: loading ? 'none' : '0 0 20px rgba(0,245,255,0.3)',
              }}
            >
              {loading ? 'Please wait…' : mode === 'login' ? '🎮 Enter the Academy' : '🚀 Create Account'}
            </button>
          </form>
        </div>

        <div style={{
          textAlign: 'center', marginTop: '1.5rem',
          color: '#2a2a5a', fontFamily: '"Exo 2"', fontSize: 12,
        }}>
          Gosu's Arcade Academy © 2024
        </div>
      </div>
    </div>
  )
}
