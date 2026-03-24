import { useProgress } from '../../hooks/useProgress'

const colours: Record<string, string> = {
  xp:     '#00f5ff',
  coin:   '#ffd700',
  badge:  '#bf5fff',
  level:  '#39ff14',
  reward: '#39ff14',
}

export default function ToastStack() {
  const { toasts, dismissToast } = useProgress()

  return (
    <div style={{
      position: 'fixed',
      top: 80,
      right: 20,
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      pointerEvents: 'none',
    }}>
      {toasts.map(t => (
        <div
          key={t.id}
          className="toast-pop"
          onClick={() => dismissToast(t.id)}
          style={{
            background: '#12122a',
            border: `1px solid ${colours[t.type]}66`,
            borderRadius: 10,
            padding: '0.6rem 1rem',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            pointerEvents: 'all',
            cursor: 'pointer',
            boxShadow: `0 0 15px ${colours[t.type]}33`,
            minWidth: 160,
          }}
        >
          <span style={{ fontSize: 20 }}>{t.icon}</span>
          <span style={{
            fontFamily: '"Rajdhani"',
            fontWeight: 700,
            fontSize: 16,
            color: colours[t.type],
            textShadow: `0 0 8px ${colours[t.type]}`,
          }}>
            {t.message}
          </span>
        </div>
      ))}
    </div>
  )
}
