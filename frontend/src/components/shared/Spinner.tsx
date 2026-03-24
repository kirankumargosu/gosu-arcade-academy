export default function Spinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '3rem', gap: 16 }}>
      <div style={{
        width: 48,
        height: 48,
        border: '3px solid #1e1e4a',
        borderTop: '3px solid #00f5ff',
        borderRadius: '50%',
        animation: 'spin 0.7s linear infinite',
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      <div style={{
        fontFamily: '"Press Start 2P"',
        fontSize: 9,
        color: '#00f5ff66',
        letterSpacing: 2,
      }}>
        {label}
      </div>
    </div>
  )
}
