import { useEffect, useState } from 'react'
import axios from 'axios'

interface Assignment {
  id:           number
  user_id:      number
  username:     string
  completed:    number
  completed_at: string | null
  assigned_at:  string
}

interface Task {
  id:          number
  title:       string
  notes:       string | null
  url:         string | null
  created_at:  string
  updated_at:  string
  assignments: Assignment[]
}

interface User {
  id:       number
  username: string
  role:     string
}

interface Props {
  allUsers: User[]
}

type Mode = 'list' | 'create' | 'edit'

export default function TasksTab({ allUsers }: Props) {
  const [tasks,   setTasks]   = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [mode,    setMode]    = useState<Mode>('list')
  const [editing, setEditing] = useState<Task | null>(null)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState('')

  // Form state
  const [title,       setTitle]       = useState('')
  const [notes,       setNotes]       = useState('')
  const [url,         setUrl]         = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [saving,      setSaving]      = useState(false)

  useEffect(() => { fetchTasks() }, [])

  async function fetchTasks() {
    setLoading(true)
    try {
      const res = await axios.get('/api/tasks/')
      setTasks(res.data.tasks)
    } catch { setError('Failed to load tasks') }
    finally { setLoading(false) }
  }

  function flash(msg: string, isError = false) {
    if (isError) { setError(msg); setTimeout(() => setError(''), 4000) }
    else         { setSuccess(msg); setTimeout(() => setSuccess(''), 3000) }
  }

  function openCreate() {
    setTitle(''); setNotes(''); setUrl(''); setSelectedIds([])
    setEditing(null); setMode('create')
  }

  function openEdit(task: Task) {
    setTitle(task.title)
    setNotes(task.notes ?? '')
    setUrl(task.url ?? '')
    setSelectedIds(task.assignments.map(a => a.user_id))
    setEditing(task); setMode('edit')
  }

  function toggleUser(uid: number) {
    setSelectedIds(ids =>
      ids.includes(uid) ? ids.filter(x => x !== uid) : [...ids, uid]
    )
  }

  function selectAll() { setSelectedIds(allUsers.map(u => u.id)) }
  function clearAll()  { setSelectedIds([]) }

  async function handleSave() {
    if (!title.trim())          return flash('Title is required', true)
    if (selectedIds.length < 1) return flash('Assign to at least one user', true)
    setSaving(true)
    try {
      if (mode === 'create') {
        const res = await axios.post('/api/tasks/', {
          title: title.trim(),
          notes: notes.trim() || null,
          url:   url.trim()   || null,
          user_ids: selectedIds,
        })
        setTasks(t => [res.data, ...t])
        flash(`Task "${title.trim()}" created`)
      } else if (editing) {
        // Update details
        const res = await axios.patch(`/api/tasks/${editing.id}`, {
          title: title.trim(),
          notes: notes.trim() || null,
          url:   url.trim()   || null,
        })
        // Update assignees
        const res2 = await axios.put(`/api/tasks/${editing.id}/assign`, {
          user_ids: selectedIds,
        })
        setTasks(t => t.map(x => x.id === editing.id ? res2.data : x))
        flash(`Task "${title.trim()}" updated`)
      }
      setMode('list')
    } catch (err: any) {
      flash(err?.response?.data?.detail || 'Failed to save task', true)
    } finally { setSaving(false) }
  }

  async function handleDelete(task: Task) {
    if (!window.confirm(`Delete task "${task.title}"? This cannot be undone.`)) return
    try {
      await axios.delete(`/api/tasks/${task.id}`)
      setTasks(t => t.filter(x => x.id !== task.id))
      flash(`Task "${task.title}" deleted`)
    } catch { flash('Failed to delete task', true) }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box',
    background: '#0a0a1a', border: '1px solid #1e1e4a',
    borderRadius: 8, color: '#e0e0ff',
    fontFamily: '"Exo 2"', fontSize: 14,
    padding: '0.65rem 0.9rem', outline: 'none',
  }

  // ── Form view ──
  if (mode === 'create' || mode === 'edit') return (
    <div className="slide-up">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <button className="btn btn-cyan" onClick={() => setMode('list')} style={{ fontSize: 12 }}>← Back</button>
        <div style={{ fontFamily: '"Press Start 2P"', fontSize: 9, color: '#ffd700' }}>
          {mode === 'create' ? '✚ CREATE TASK' : '✎ EDIT TASK'}
        </div>
      </div>

      {error   && <div style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:8, padding:'0.6rem 1rem', color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>⚠️ {error}</div>}

      <div className="arcade-card" style={{ padding: '1.5rem', marginBottom: '1rem' }}>
        {/* Title */}
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display:'block', fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>
            Title <span style={{ color:'#ff2d78' }}>*</span>
          </label>
          <input
            style={inputStyle} value={title} onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Complete Chapter 3 Reading"
            onFocus={e => e.target.style.borderColor='#00f5ff'}
            onBlur={e => e.target.style.borderColor='#1e1e4a'}
          />
        </div>

        {/* Notes */}
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display:'block', fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>
            Notes <span style={{ color:'#3a3a6a' }}>(optional)</span>
          </label>
          <textarea
            style={{ ...inputStyle, resize:'vertical' } as React.CSSProperties}
            rows={3} value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Any additional instructions or context…"
            onFocus={e => e.target.style.borderColor='#00f5ff'}
            onBlur={e => e.target.style.borderColor='#1e1e4a'}
          />
        </div>

        {/* URL */}
        <div>
          <label style={{ display:'block', fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>
            URL <span style={{ color:'#3a3a6a' }}>(optional)</span>
          </label>
          <input
            style={inputStyle} value={url} onChange={e => setUrl(e.target.value)}
            placeholder="https://…"
            onFocus={e => e.target.style.borderColor='#00f5ff'}
            onBlur={e => e.target.style.borderColor='#1e1e4a'}
          />
        </div>
      </div>

      {/* Assign to */}
      <div className="arcade-card" style={{ padding: '1.5rem', marginBottom: '1.25rem' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
          <label style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1 }}>
            Assign To <span style={{ color:'#ff2d78' }}>*</span>
          </label>
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={selectAll} className="btn btn-cyan" style={{ fontSize:11, padding:'0.25rem 0.7rem' }}>All</button>
            <button onClick={clearAll}  className="btn"          style={{ fontSize:11, padding:'0.25rem 0.7rem', background:'transparent', border:'1px solid #1e1e4a', color:'#3a3a6a' }}>None</button>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(160px, 1fr))', gap:8 }}>
          {allUsers.map(u => {
            const sel = selectedIds.includes(u.id)
            return (
              <button key={u.id} onClick={() => toggleUser(u.id)} style={{
                background: sel ? '#00f5ff22' : '#0a0a1a',
                border: `1px solid ${sel ? '#00f5ff' : '#1e1e4a'}`,
                borderRadius: 8, padding: '0.5rem 0.75rem',
                color: sel ? '#00f5ff' : '#6868a0',
                cursor: 'pointer', fontFamily:'"Exo 2"', fontWeight:700,
                fontSize: 13, textAlign:'left', transition:'all 0.15s',
              }}>
                {sel ? '✓ ' : ''}{u.username.charAt(0).toUpperCase() + u.username.slice(1)}
                <span style={{ fontSize:10, opacity:0.6, marginLeft:4 }}>({u.role})</span>
              </button>
            )
          })}
        </div>
        <div style={{ marginTop:8, fontFamily:'"Exo 2"', fontSize:12, color:'#3a3a6a' }}>
          {selectedIds.length} user{selectedIds.length !== 1 ? 's' : ''} selected
        </div>
      </div>

      <div style={{ display:'flex', gap:10 }}>
        <button className="btn btn-solid-cyan" disabled={saving} onClick={handleSave}>
          {saving ? 'Saving…' : mode === 'create' ? '✚ Create Task' : '✓ Save Changes'}
        </button>
        <button className="btn" onClick={() => setMode('list')}
          style={{ background:'transparent', border:'1px solid #1e1e4a', color:'#3a3a6a' }}>
          Cancel
        </button>
      </div>
    </div>
  )

  // ── List view ──
  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'1.25rem' }}>
        <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#ffd700' }}>
          TASK MANAGEMENT
        </div>
        <button className="btn btn-solid-yellow" onClick={openCreate}>✚ Create Task</button>
      </div>

      {error   && <div style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:8, padding:'0.6rem 1rem', color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>⚠️ {error}</div>}
      {success && <div style={{ background:'#39ff1411', border:'1px solid #39ff1444', borderRadius:8, padding:'0.6rem 1rem', color:'#39ff14', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>✅ {success}</div>}

      {loading ? (
        <div style={{ color:'#3a3a6a', fontFamily:'"Exo 2"', padding:'2rem', textAlign:'center' }}>Loading…</div>
      ) : tasks.length === 0 ? (
        <div style={{ textAlign:'center', padding:'3rem', color:'#3a3a6a', fontFamily:'"Exo 2"' }}>
          No tasks yet. Create one to get started!
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {[
            ...tasks.filter(t => t.assignments.some(a => !a.completed)).sort((a,b) => a.title.localeCompare(b.title)),
            ...tasks.filter(t => t.assignments.length > 0 && t.assignments.every(a => a.completed)).sort((a,b) => a.title.localeCompare(b.title)),
            ...tasks.filter(t => t.assignments.length === 0).sort((a,b) => a.title.localeCompare(b.title)),
          ].map(task => {
            const total    = task.assignments.length
            const done     = task.assignments.filter(a => a.completed).length
            const allDone  = total > 0 && done === total
            return (
              <div key={task.id} className="arcade-card" style={{
                padding: '1.25rem',
                borderColor: allDone ? '#39ff1433' : '#1e1e4a',
              }}>
                <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:12 }}>
                  <div style={{ flex:1 }}>
                    {/* Title row */}
                    <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
                      <span style={{ fontSize:16 }}>{allDone ? '✅' : '📋'}</span>
                      <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color: allDone ? '#39ff14' : '#e0e0ff', fontSize:17 }}>
                        {task.title}
                      </span>
                      <span style={{
                        fontFamily:'"Exo 2"', fontSize:11,
                        color: done === total ? '#39ff14' : '#ffd700',
                        background: done === total ? '#39ff1411' : '#ffd70011',
                        border: `1px solid ${done === total ? '#39ff1444' : '#ffd70044'}`,
                        borderRadius:20, padding:'1px 8px',
                      }}>
                        {done}/{total} done
                      </span>
                    </div>

                    {/* Notes */}
                    {task.notes && (
                      <div style={{ color:'#8888aa', fontFamily:'"Exo 2"', fontSize:13, marginBottom:4, marginLeft:26 }}>
                        {task.notes}
                      </div>
                    )}

                    {/* URL */}
                    {task.url && (
                      <div style={{ marginLeft:26, marginBottom:6 }}>
                        <a href={task.url} target="_blank" rel="noreferrer" style={{
                          color:'#00f5ff', fontFamily:'"Exo 2"', fontSize:12,
                          textDecoration:'none',
                        }}>
                          🔗 {task.url.length > 50 ? task.url.slice(0, 50) + '…' : task.url}
                        </a>
                      </div>
                    )}

                    {/* Assignees */}
                    <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginLeft:26, marginTop:6 }}>
                      {task.assignments.map(a => (
                        <span key={a.id} style={{
                          fontFamily:'"Exo 2"', fontSize:11, fontWeight:700,
                          color: a.completed ? '#39ff14' : '#6868a0',
                          background: a.completed ? '#39ff1411' : '#1e1e4a',
                          border: `1px solid ${a.completed ? '#39ff1444' : '#2a2a5a'}`,
                          borderRadius:20, padding:'2px 8px',
                        }}>
                          {a.completed ? '✓ ' : ''}{a.username.charAt(0).toUpperCase() + a.username.slice(1)}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                    <button onClick={() => openEdit(task)} className="btn btn-cyan"
                      style={{ fontSize:11, padding:'0.3rem 0.7rem' }}>
                      ✎ Edit
                    </button>
                    <button onClick={() => handleDelete(task)}
                      style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:6,
                        color:'#ff2d78', fontSize:12, padding:'0.3rem 0.7rem',
                        cursor:'pointer', fontFamily:'"Exo 2"' }}>
                      🗑
                    </button>
                  </div>
                </div>

                <div style={{ marginTop:8, fontFamily:'"Exo 2"', fontSize:11, color:'#3a3a6a' }}>
                  Created {new Date(task.created_at).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'2-digit' })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
