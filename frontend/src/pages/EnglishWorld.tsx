import { useState, useEffect } from 'react'
import { getEnglishTheme } from '../api'
import ReadingComp from '../components/english/ReadingComp'
import WritingComp from '../components/english/WritingComp'

type View = 'menu' | 'reading' | 'writing'

export default function EnglishWorld() {
  const [view, setView]   = useState<View>('menu')
  const [theme, setTheme] = useState('')

  useEffect(() => {
    getEnglishTheme().then(t => setTheme(t.theme)).catch(() => setTheme('Creative Writing'))
  }, [])

  if (view === 'reading') return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <PageHeader title="📖 READING COMPREHENSION" color="#bf5fff" onBack={() => setView('menu')} />
      <ReadingComp theme={theme} onBack={() => setView('menu')} />
    </div>
  )

  if (view === 'writing') return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <PageHeader title="✍️ WRITING COMPREHENSION" color="#bf5fff" onBack={() => setView('menu')} />
      <WritingComp theme={theme} onBack={() => setView('menu')} />
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* World header */}
      <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
        <div style={{ fontSize: 56, marginBottom: 12 }}>📖</div>
        <div style={{
          fontFamily: '"Press Start 2P"', fontSize: 14,
          color: '#bf5fff', textShadow: '0 0 12px #bf5fff',
          marginBottom: 8,
        }}>
          ENGLISH WORLD
        </div>
        <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 16 }}>
          This week's theme:
          <span style={{ color: '#bf5fff', fontWeight: 700, marginLeft: 6 }}>"{theme}"</span>
        </div>
      </div>

      {/* Activity cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
        <ActivityCard
          emoji="📜"
          title="READING"
          subtitle="Comprehension"
          color="#bf5fff"
          xpRange="20–60 XP"
          description="Read an AI-generated passage on this week's theme and answer 4 comprehension questions in your own words."
          items={['Main Idea', 'Inference', 'Vocabulary', 'Personal Opinion']}
          onClick={() => setView('reading')}
        />
        <ActivityCard
          emoji="✍️"
          title="WRITING"
          subtitle="3-Draft Workshop"
          color="#00f5ff"
          xpRange="40–100 XP"
          description="Write 3 drafts of a creative piece. Get AI feedback after each draft and improve your writing step by step."
          items={['Draft 1 → Feedback', 'Draft 2 → Feedback', 'Final Draft → Rating']}
          onClick={() => setView('writing')}
        />
      </div>

      {/* Tips */}
      <div className="arcade-card" style={{ padding: '1rem 1.25rem', borderColor: '#bf5fff22' }}>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#3a3a6a', marginBottom: 10 }}>
          💡 TIPS FOR THIS WEEK
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[
            'Answer reading questions in complete sentences for full marks',
            'Use descriptive language and varied sentence structures in writing',
            'Connect your writing to the theme to score higher',
          ].map((tip, i) => (
            <div key={i} style={{ color: '#6868a0', fontSize: 13, fontFamily: '"Exo 2"' }}>• {tip}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PageHeader({ title, color, onBack }: { title: string; color: string; onBack: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
      <button className="btn btn-purple" onClick={onBack} style={{ fontSize: 12, padding: '0.4rem 0.9rem' }}>
        ← Back
      </button>
      <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color, textShadow: `0 0 8px ${color}` }}>
        {title}
      </div>
    </div>
  )
}

function ActivityCard({ emoji, title, subtitle, color, xpRange, description, items, onClick }: {
  emoji: string; title: string; subtitle: string; color: string;
  xpRange: string; description: string; items: string[]; onClick: () => void
}) {
  return (
    <div
      className="arcade-card"
      onClick={onClick}
      style={{
        padding: '1.5rem',
        cursor: 'pointer',
        borderColor: color + '33',
      }}
      onMouseEnter={e => {
        const el = e.currentTarget as HTMLDivElement
        el.style.borderColor = color
        el.style.boxShadow = `0 0 20px ${color}22`
        el.style.transform = 'translateY(-3px)'
      }}
      onMouseLeave={e => {
        const el = e.currentTarget as HTMLDivElement
        el.style.borderColor = color + '33'
        el.style.boxShadow = 'none'
        el.style.transform = 'translateY(0)'
      }}
    >
      <div style={{ fontSize: 36, marginBottom: 10 }}>{emoji}</div>
      <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color, marginBottom: 4 }}>{title}</div>
      <div style={{ fontFamily: '"Rajdhani"', color: '#8888aa', fontSize: 14, marginBottom: 12 }}>{subtitle}</div>
      <div style={{ fontFamily: '"Exo 2"', color: '#c8c8e8', fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>
        {description}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 }}>
        {items.map((item, i) => (
          <div key={i} style={{ fontSize: 12, color: '#6868a0', fontFamily: '"Exo 2"' }}>→ {item}</div>
        ))}
      </div>
      <div style={{
        fontFamily: '"Rajdhani"', fontWeight: 700, fontSize: 14,
        color, textShadow: `0 0 6px ${color}`,
      }}>
        {xpRange}
      </div>
    </div>
  )
}
