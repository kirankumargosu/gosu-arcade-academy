import { useAuth } from '../context/AuthContext'

export default function GuestWall() {
  const { user, logout } = useAuth()

  return (
    <div style={{
      minHeight: 'calc(100vh - 60px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '2rem',
    }}>
      <div style={{
        background: '#12122a',
        border: '1px solid #ffd70033',
        borderRadius: 16,
        padding: '3rem 2.5rem',
        maxWidth: 480,
        width: '100%',
        textAlign: 'center',
        boxShadow: '0 0 40px rgba(255,215,0,0.05)',
      }}>
        <div style={{ fontSize: 56, marginBottom: 16 }}>⏳</div>

        <div style={{
          fontFamily: '"Press Start 2P"',
          fontSize: 11,
          color: '#ffd700',
          textShadow: '0 0 10px #ffd700',
          marginBottom: 12,
          lineHeight: 1.8,
        }}>
          AWAITING ACCESS
        </div>

        <div style={{
          fontFamily: '"Rajdhani"',
          color: '#8888aa',
          fontSize: 18,
          marginBottom: '1.5rem',
          lineHeight: 1.6,
        }}>
          Hey <span style={{ color: '#ffd700', fontWeight: 700 }}>{user?.username}</span>! 👋
          <br />
          Your account is registered but needs to be activated by the admin before you can play.
        </div>

        <div style={{
          background: '#ffd70011',
          border: '1px solid #ffd70033',
          borderRadius: 10,
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          fontFamily: '"Exo 2"',
          color: '#ffd700',
          fontSize: 14,
          lineHeight: 1.6,
        }}>
          💡 Ask the admin to change your role from <strong>Guest</strong> to <strong>User</strong> in the Admin Panel.
          Once that's done, come back and log in again!
        </div>

        <div style={{
          display: 'flex',
          gap: 10,
          justifyContent: 'center',
        }}>
          <button
            onClick={() => window.location.reload()}
            className="btn btn-yellow"
          >
            🔄 Check Again
          </button>
          <button
            onClick={logout}
            className="btn"
            style={{
              background: 'transparent',
              border: '1px solid #1e1e4a',
              color: '#3a3a6a',
              fontSize: 13,
            }}
          >
            ⏏ Logout
          </button>
        </div>
      </div>
    </div>
  )
}
