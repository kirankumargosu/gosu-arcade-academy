import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

type Tab = 'reading' | 'writing' | 'maths' | 'science'
type Filter = 'week' | 'month' | 'all'

const DIFF_COLORS: Record<string, string> = { easy:'#39ff14', medium:'#ffd700', hard:'#ff2d78' }

export default function HistoryPage() {
  const { user }     = useAuth()
  const navigate     = useNavigate()
  const { userId }   = useParams<{ userId?: string }>()
  const isParent     = user?.role === 'parent'
  const isAdminView  = user?.role === 'admin' && !!userId
  const [tab,    setTab]    = useState<Tab>('reading')
  const [filter, setFilter] = useState<Filter>('week')
  const [data,   setData]   = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [sessionDetail, setSessionDetail] = useState<any>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    const url = isAdminView
      ? `/api/admin/student/${userId}/history`
      : isParent
        ? '/api/parent/child/history'
        : '/api/progress/history'
    axios.get(url, { headers: authHeaders() })
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [isParent])

  function filterByTime(arr: any[]) {
    if (filter === 'all') return arr
    const now     = new Date()
    const cutoff  = new Date(now.getTime() - (filter === 'week' ? 7 : 30) * 24 * 60 * 60 * 1000)
    return arr.filter((r: any) => new Date(r.created_at) >= cutoff)
  }

  async function loadDetail(type: Tab, id: number) {
    if (expanded === id) { setExpanded(null); setSessionDetail(null); return }
    setExpanded(id)
    setDetailLoading(true)
    setSessionDetail(null)
    try {
      let apiUrl: string
      if (isAdminView) {
        apiUrl = `/api/admin/student/${userId}/session/${type}/${id}`
      } else if (isParent) {
        apiUrl = `/api/parent/child/session/${type}/${id}`
      } else {
        apiUrl = `/api/${type}/session/${id}`
      }
      const r = await axios.get(apiUrl, { headers: authHeaders() })
      setSessionDetail(r.data)
    } catch { setSessionDetail(null) }
    finally { setDetailLoading(false) }
  }

  function fmt(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'2-digit', hour:'2-digit', minute:'2-digit' })
  }

  const tabs: [Tab, string, string][] = [
    ['reading', '📖 Reading',  '#bf5fff'],
    ['writing', '✍️ Writing',  '#00f5ff'],
    ['maths',   '➗ Maths',    '#ffd700'],
    ['science', '🔬 Science',  '#39ff14'],
  ]

  const reading  = filterByTime(data?.reading  || [])
  const writing  = filterByTime(data?.writing  || [])
  const maths    = filterByTime(data?.maths    || [])
  const sciLessons = filterByTime(data?.science_lessons || [])
  const sciWS      = filterByTime(data?.science_worksheets || [])

  const counts: Record<Tab, number> = {
    reading: reading.length,
    writing: writing.length,
    maths:   maths.length,
    science: sciLessons.length + sciWS.length,
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:'1.75rem' }}>
        <button className="btn btn-cyan" onClick={() => navigate(isAdminView ? `/admin/student/${userId}` : isParent ? '/parent' : '/')}
          style={{ fontSize:12, padding:'0.4rem 0.9rem' }}>← Back</button>
        <div style={{ fontFamily:'"Press Start 2P"', fontSize:11, color:'#ffd700', textShadow:'0 0 10px #ffd700' }}>
          📊 HISTORY
        </div>
      </div>

      {/* Filter */}
      <div style={{ display:'flex', gap:6, marginBottom:'1.25rem' }}>
        {(['week','month','all'] as Filter[]).map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            background: filter===f ? '#ffd70022' : 'transparent',
            border: `1px solid ${filter===f ? '#ffd700' : '#1e1e4a'}`,
            borderRadius:8, padding:'0.4rem 0.9rem',
            color: filter===f ? '#ffd700' : '#5a5a8a',
            cursor:'pointer', fontFamily:'"Exo 2"', fontWeight:700, fontSize:12,
            textTransform:'uppercase', letterSpacing:1,
          }}>
            {f === 'week' ? 'This Week' : f === 'month' ? 'This Month' : 'All Time'}
          </button>
        ))}
      </div>

      {/* Subject tabs */}
      <div style={{ display:'flex', gap:4, marginBottom:'1.25rem', overflowX:'auto' }}>
        {tabs.map(([t, label, color]) => (
          <button key={t} onClick={() => { setTab(t); setExpanded(null); setSessionDetail(null) }} style={{
            background: tab===t ? `${color}22` : 'transparent',
            border: `1px solid ${tab===t ? color : '#1e1e4a'}`,
            borderRadius:8, padding:'0.5rem 1rem',
            color: tab===t ? color : '#5a5a8a',
            cursor:'pointer', fontFamily:'"Exo 2"', fontWeight:700, fontSize:13,
            whiteSpace:'nowrap', transition:'all 0.15s',
          }}>
            {label}
            <span style={{
              marginLeft:6, fontSize:10, fontWeight:400,
              background: tab===t ? `${color}33` : '#1e1e4a',
              borderRadius:20, padding:'1px 6px',
              color: tab===t ? color : '#3a3a6a',
            }}>{counts[t]}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign:'center', padding:'3rem', color:'#3a3a6a', fontFamily:'"Exo 2"' }}>Loading…</div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>

          {/* ── Reading ── */}
          {tab === 'reading' && reading.map((r: any) => (
            <SessionCard key={r.id} color="#bf5fff"
              title={`Reading — ${r.week_theme}`}
              meta={[`Score: ${r.score ?? '—'}/4`, `+${r.xp_earned} XP`]}
              date={fmt(r.created_at)} completed={r.completed}
              expanded={expanded === r.id}
              onToggle={() => loadDetail('reading', r.id)}
            >
              {detailLoading && expanded === r.id && <DetailLoader />}
              {sessionDetail && expanded === r.id && (
                <ReadingDetail data={sessionDetail} />
              )}
            </SessionCard>
          ))}
          {tab === 'reading' && reading.length === 0 && <EmptyState />}

          {/* ── Writing ── */}
          {tab === 'writing' && writing.map((r: any) => (
            <SessionCard key={r.id} color="#00f5ff"
              title={`Writing — ${r.week_theme}`}
              meta={[`Rating: ${r.final_rating ?? '—'}/10`, `+${r.xp_earned} XP`]}
              date={fmt(r.created_at)} completed={r.completed}
              expanded={expanded === r.id}
              onToggle={() => loadDetail('writing', r.id)}
            >
              {detailLoading && expanded === r.id && <DetailLoader />}
              {sessionDetail && expanded === r.id && (
                <WritingDetail data={sessionDetail} />
              )}
            </SessionCard>
          ))}
          {tab === 'writing' && writing.length === 0 && <EmptyState />}

          {/* ── Maths ── */}
          {tab === 'maths' && maths.map((r: any) => (
            <SessionCard key={r.id} color="#ffd700"
              title={`${r.session_type === 'daily' ? '⚡ Daily' : r.session_type === 'boss' ? '⚔️ Boss' : '🔬 Deep Dive'} — ${r.topic}`}
              meta={[`Score: ${r.score ?? '—'}/${r.total ?? '—'}`, `+${r.xp_earned} XP`, `+${r.coins_earned} 🪙`]}
              date={fmt(r.created_at)} completed={r.completed}
              expanded={expanded === r.id}
              onToggle={() => loadDetail('maths', r.id)}
            >
              {detailLoading && expanded === r.id && <DetailLoader />}
              {sessionDetail && expanded === r.id && (
                <MathsDetail data={sessionDetail} />
              )}
            </SessionCard>
          ))}
          {tab === 'maths' && maths.length === 0 && <EmptyState />}

          {/* ── Science ── */}
          {tab === 'science' && (
            <>
              {sciLessons.map((r: any) => (
                <SessionCard key={`l${r.id}`} color="#39ff14"
                  title={`📚 Lesson — ${r.topic} ${r.part}`}
                  meta={[r.subject, `Score: ${r.score ?? '—'}/3`, `+${r.xp_earned} XP`]}
                  date={fmt(r.created_at)} completed={r.completed}
                  expanded={false} onToggle={() => {}}
                >
                  <div style={{ color:'#5a5a8a', fontSize:12, fontFamily:'"Exo 2"', padding:'0.5rem 0' }}>
                    Session details coming soon
                  </div>
                </SessionCard>
              ))}
              {sciWS.map((r: any) => (
                <SessionCard key={`w${r.id}`} color="#00f5ff"
                  title={`📋 Worksheet — ${r.topic} ${r.part}`}
                  meta={[
                    r.subject,
                    `Easy: ${r.score_easy}/5`,
                    `Med: ${r.score_medium}/5`,
                    `Hard: ${r.score_hard}/5`,
                    `+${r.xp_earned} XP`,
                  ]}
                  date={fmt(r.created_at)} completed={r.completed}
                  expanded={false} onToggle={() => {}}
                >
                  <div style={{ color:'#5a5a8a', fontSize:12, fontFamily:'"Exo 2"', padding:'0.5rem 0' }}>
                    Session details coming soon
                  </div>
                </SessionCard>
              ))}
              {sciLessons.length + sciWS.length === 0 && <EmptyState />}
            </>
          )}

        </div>
      )}
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SessionCard({ color, title, meta, date, completed, expanded, onToggle, children }: {
  color:string; title:string; meta:string[]; date:string; completed:number;
  expanded:boolean; onToggle:()=>void; children?:React.ReactNode
}) {
  return (
    <div className="arcade-card" style={{ padding:'1rem 1.2rem', borderColor: expanded ? `${color}66` : undefined }}>
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', cursor:'pointer' }}
        onClick={onToggle}>
        <div style={{ flex:1 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
            <span style={{ width:8, height:8, borderRadius:'50%', background: completed ? '#39ff14' : '#3a3a6a', display:'inline-block', flexShrink:0 }} />
            <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#e0e0ff', fontSize:15 }}>{title}</span>
          </div>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
            {meta.map((m,i) => (
              <span key={i} style={{ fontFamily:'"Exo 2"', fontSize:12, color:i===0?color:'#5a5a8a' }}>{m}</span>
            ))}
            <span style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#3a3a6a' }}>{date}</span>
          </div>
        </div>
        <span style={{ color:'#3a3a6a', fontSize:14, marginLeft:8 }}>{expanded ? '▲' : '▼'}</span>
      </div>
      {expanded && <div style={{ marginTop:'0.75rem', paddingTop:'0.75rem', borderTop:'1px solid #1e1e4a' }}>{children}</div>}
    </div>
  )
}

function DetailLoader() {
  return <div style={{ color:'#3a3a6a', fontFamily:'"Exo 2"', fontSize:12, padding:'0.5rem 0' }}>Loading…</div>
}

function EmptyState() {
  return <div style={{ textAlign:'center', padding:'2rem', color:'#3a3a6a', fontFamily:'"Exo 2"', fontSize:13 }}>No sessions found for this period.</div>
}

function ReadingDetail({ data }: { data: any }) {
  return (
    <div>
      <div style={{ color:'#c8c8e8', fontFamily:'"Exo 2"', fontSize:13, lineHeight:1.7, marginBottom:'0.75rem', background:'#0a0a1a', borderRadius:8, padding:'0.75rem' }}>
        {data.passage}
      </div>
      {data.questions?.map((q: any, i: number) => {
        const fb = data.feedback?.[i]
        const ans = data.answers?.[q.id]
        return (
          <div key={q.id} style={{ marginBottom:'0.6rem', padding:'0.6rem 0.75rem', background:'#0a0a1a', borderRadius:8, border:`1px solid ${fb?.correct ? '#39ff1433' : '#ff2d7833'}` }}>
            <div style={{ fontFamily:'"Exo 2"', fontSize:12, color:'#8888aa', marginBottom:3 }}>Q{i+1}: {q.question}</div>
            {ans && <div style={{ fontFamily:'"Exo 2"', fontSize:12, color:'#c8c8e8', marginBottom:3 }}>Answer: "{ans}"</div>}
            {fb && <div style={{ fontFamily:'"Exo 2"', fontSize:12, color: fb.correct ? '#39ff14' : '#ffaa44', fontStyle:'italic' }}>
              {fb.correct ? `✅ ${fb.praise}` : `❌ ${fb.explanation}`}
            </div>}
          </div>
        )
      })}
    </div>
  )
}

function WritingDetail({ data }: { data: any }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
      {data.prompt && (
        <div style={{ background:'#0a0a1a', borderRadius:8, padding:'0.75rem', border:'1px solid #bf5fff33' }}>
          <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#bf5fff', marginBottom:4, textTransform:'uppercase', letterSpacing:1 }}>Prompt</div>
          <div style={{ fontFamily:'"Exo 2"', fontSize:13, color:'#c8c8e8' }}>{data.prompt}</div>
        </div>
      )}
      {[1,2,3].map(n => {
        const draft = data[`draft${n}`]
        const fb    = n < 3 ? data[`feedback${n}`] : data.final_feedback
        if (!draft) return null
        return (
          <div key={n} style={{ background:'#0a0a1a', borderRadius:8, padding:'0.75rem', border:'1px solid #1e1e4a' }}>
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#ffd700', marginBottom:6, textTransform:'uppercase', letterSpacing:1 }}>
              {n === 3 ? 'Final Draft' : `Draft ${n}`}
              {n === 3 && data.final_rating && <span style={{ color:'#39ff14', marginLeft:8 }}>Rating: {data.final_rating}/10</span>}
            </div>
            <div style={{ fontFamily:'"Exo 2"', fontSize:13, color:'#c8c8e8', lineHeight:1.7, marginBottom: fb ? 8 : 0 }}>{draft}</div>
            {fb && (
              <div style={{ borderTop:'1px solid #1e1e4a', paddingTop:8 }}>
                <div style={{ fontFamily:'"Exo 2"', fontSize:12, color:'#8888aa', fontStyle:'italic' }}>{fb.feedback}</div>
                {fb.positives?.map((p: string, i: number) => (
                  <div key={i} style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#39ff14', marginTop:2 }}>✓ {p}</div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function MathsDetail({ data }: { data: any }) {
  return (
    <div>
      {data.feedback?.map((r: any, i: number) => (
        <div key={r.id} style={{
          marginBottom:'0.5rem', padding:'0.6rem 0.75rem',
          background:'#0a0a1a', borderRadius:8,
          border:`1px solid ${r.correct ? '#39ff1433' : '#ff2d7833'}`,
        }}>
          <div style={{ fontFamily:'"Exo 2"', fontSize:12, color:'#8888aa', marginBottom:3 }}>Q{i+1}: {r.question}</div>
          <div style={{ display:'flex', gap:12, fontFamily:'"Exo 2"', fontSize:12 }}>
            <span style={{ color: r.correct ? '#39ff14' : '#ff2d78' }}>
              {r.correct ? '✅' : '❌'} Your answer: {r.your_answer || '(none)'}
            </span>
            {!r.correct && <span style={{ color:'#39ff14' }}>Correct: {r.correct_answer}</span>}
          </div>
          {!r.correct && r.explanation && (
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#ffaa44', fontStyle:'italic', marginTop:3 }}>💡 {r.explanation}</div>
          )}
        </div>
      ))}
    </div>
  )
}
