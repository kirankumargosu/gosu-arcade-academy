import { useEffect, useState } from 'react'
import axios from 'axios'

interface ScheduleOption {
  topic:   string
  part:    string
  subject: string
  emoji:   string
}

interface ScheduleData {
  auto:             ScheduleOption
  current_override: { topic: string; part: string } | null
  is_override:      boolean
  all_options:      ScheduleOption[]
  week:             number
  school_year:      number
  curriculum_stage: string
}

const SUBJECT_COLORS: Record<string, string> = {
  Physics:   '#00f5ff',
  Chemistry: '#ff8c00',
  Biology:   '#39ff14',
}

export default function ScienceScheduleTab() {
  const [data,    setData]    = useState<ScheduleData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving,  setSaving]  = useState(false)
  const [selTopic, setSelTopic] = useState('')
  const [selPart,  setSelPart]  = useState('Part 1')
  const [schoolYear, setSchoolYear] = useState(8)
  const [error,    setError]    = useState('')
  const [success,  setSuccess]  = useState('')

  useEffect(() => { fetchSchedule(8) }, [])

  async function fetchSchedule(year = schoolYear) {
    setLoading(true)
    try {
      const res = await axios.get('/api/science/admin/schedule', { params: { school_year: year } })
      setData(res.data)
      setSchoolYear(res.data.school_year)
      setSelTopic(res.data.current_override?.topic || res.data.auto.topic)
      setSelPart(res.data.current_override?.part   || res.data.auto.part)
    } catch { setError('Failed to load schedule') }
    finally { setLoading(false) }
  }

  function flash(msg: string, isError = false) {
    if (isError) { setError(msg); setTimeout(() => setError(''), 4000) }
    else         { setSuccess(msg); setTimeout(() => setSuccess(''), 3000) }
  }

  async function saveOverride() {
    setSaving(true)
    try {
      await axios.post('/api/science/admin/schedule', { topic: selTopic, part: selPart, school_year: schoolYear })
      await fetchSchedule()
      flash(`Science topic set to "${selTopic} ${selPart}"`)
    } catch (e: any) {
      flash(e?.response?.data?.detail || 'Failed to save', true)
    } finally { setSaving(false) }
  }

  async function resetToAuto() {
    setSaving(true)
    try {
      await axios.post('/api/science/admin/schedule', { topic: null, part: null, school_year: schoolYear })
      await fetchSchedule()
      flash('Science topic reset to auto-rotation')
    } catch { flash('Failed to reset', true) }
    finally { setSaving(false) }
  }

  if (loading) return (
    <div style={{ color: '#3a3a6a', fontFamily: '"Exo 2"', padding: '2rem', textAlign: 'center' }}>Loading…</div>
  )
  if (!data) return null

  // Group options by subject
  const bySubject: Record<string, ScheduleOption[]> = {}
  data.all_options.forEach(o => {
    if (!bySubject[o.subject]) bySubject[o.subject] = []
    bySubject[o.subject].push(o)
  })

  return (
    <div>
      <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#00f5ff', marginBottom: 16 }}>
        🔬 SCIENCE WEEKLY SCHEDULE
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#8888aa', fontFamily: '"Exo 2"', fontSize: 13, marginBottom: 16 }}>
        Schedule for
        <select
          className="arcade-input"
          value={schoolYear}
          disabled={saving}
          onChange={event => {
            const year = Number(event.target.value)
            setSchoolYear(year)
            fetchSchedule(year)
          }}
          style={{ width: 'auto' }}
        >
          {Array.from({ length: 13 }, (_, index) => index + 1).map(year => (
            <option key={year} value={year}>Year {year}</option>
          ))}
        </select>
        <span>{data.curriculum_stage}</span>
      </label>

      {error   && <div style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:8, padding:'0.6rem 1rem', color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>⚠️ {error}</div>}
      {success && <div style={{ background:'#39ff1411', border:'1px solid #39ff1444', borderRadius:8, padding:'0.6rem 1rem', color:'#39ff14', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>✅ {success}</div>}

      {/* Current status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1.5rem' }}>
        <div style={{ fontFamily: '"Exo 2"', color: '#8888aa', fontSize: 13 }}>Week {data.week} — Current:</div>
        <div style={{ fontFamily: '"Rajdhani"', fontWeight: 700, color: '#00f5ff', fontSize: 16 }}>
          {data.is_override
            ? `${data.current_override?.topic} ${data.current_override?.part}`
            : `${data.auto.topic} ${data.auto.part} (auto)`}
        </div>
        {data.is_override && (
          <span style={{ background:'#00f5ff22', border:'1px solid #00f5ff44', borderRadius:20,
            padding:'2px 8px', color:'#00f5ff', fontSize:11, fontFamily:'"Exo 2"' }}>
            OVERRIDE ACTIVE
          </span>
        )}
        {!data.is_override && (
          <span style={{ background:'#3a3a6a22', border:'1px solid #3a3a6a44', borderRadius:20,
            padding:'2px 8px', color:'#3a3a6a', fontSize:11, fontFamily:'"Exo 2"' }}>
            AUTO-ROTATION
          </span>
        )}
      </div>

      {/* Topic picker */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ fontFamily: '"Exo 2"', color: '#5a5a8a', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
          SELECT TOPIC & PART
        </div>
        {Object.entries(bySubject).map(([subject, options]) => {
          const sc = SUBJECT_COLORS[subject]
          // Get unique topics
          const topics = [...new Set(options.map(o => o.topic))]
          return (
            <div key={subject} style={{ marginBottom: '1.25rem' }}>
              <div style={{
                fontFamily: '"Exo 2"', fontWeight: 700, fontSize: 12,
                color: sc, marginBottom: 8,
                textTransform: 'uppercase', letterSpacing: 1,
              }}>
                {options[0]?.emoji} {subject}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                {topics.map(topic => (
                  options.filter(option => option.topic === topic).map(option => {
                    const sel = selTopic === topic && selPart === option.part
                    return (
                      <button key={`${topic}-${option.part}`}
                        onClick={() => { setSelTopic(topic); setSelPart(option.part) }}
                        style={{
                          background: sel ? `${sc}22` : '#0a0a1a',
                          border: `1px solid ${sel ? sc : '#1e1e4a'}`,
                          borderRadius: 8, padding: '0.6rem 0.9rem',
                          color: sel ? sc : '#6868a0',
                          cursor: 'pointer', fontFamily: '"Exo 2"', fontSize: 13,
                          textAlign: 'left', transition: 'all 0.15s',
                        }}>
                        {sel ? '✓ ' : ''}{topic} — {option.part}
                      </button>
                    )
                  })
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-solid-cyan" disabled={saving} onClick={saveOverride}>
          {saving ? 'Saving…' : `Set: ${selTopic} ${selPart}`}
        </button>
        {data.is_override && (
          <button className="btn btn-cyan" disabled={saving} onClick={resetToAuto}>
            ↺ Reset to Auto-Rotation
          </button>
        )}
      </div>

      {/* Auto schedule preview */}
      <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid #1e1e4a' }}>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 8, color: '#3a3a6a', marginBottom: 12 }}>
          AUTO-ROTATION SCHEDULE ({data.all_options.length} PARTS)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 300, overflowY: 'auto' }}>
          {data.all_options.map((o, i) => {
            const sc      = SUBJECT_COLORS[o.subject]
            const isAuto  = !data.is_override && data.auto.topic === o.topic && data.auto.part === o.part
            return (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '0.4rem 0.75rem',
                background: isAuto ? `${sc}11` : 'transparent',
                border: `1px solid ${isAuto ? sc + '44' : 'transparent'}`,
                borderRadius: 6,
                fontFamily: '"Exo 2"', fontSize: 12,
              }}>
                <span style={{ color: '#3a3a6a', minWidth: 24 }}>W{i + 1}</span>
                <span style={{ fontSize: 14 }}>{o.emoji}</span>
                <span style={{ color: sc, fontWeight: 700 }}>{o.subject}</span>
                <span style={{ color: '#8888aa' }}>{o.topic} — {o.part}</span>
                {isAuto && <span style={{ color: sc, fontSize: 10, marginLeft: 'auto' }}>← THIS WEEK</span>}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
