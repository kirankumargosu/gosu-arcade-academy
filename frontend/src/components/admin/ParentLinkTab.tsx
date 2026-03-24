import { useEffect, useState } from 'react'
import axios from 'axios'

interface AdminUser {
  id:       number
  username: string
  role:     string
}

interface Link {
  id:          number
  parent_id:   number
  child_id:    number
  parent_name: string
  child_name:  string
  created_at:  string
}

interface Props { allUsers: AdminUser[] }

export default function ParentLinkTab({ allUsers }: Props) {
  const [links,     setLinks]     = useState<Link[]>([])
  const [selParent, setSelParent] = useState<number | null>(null)
  const [selChild,  setSelChild]  = useState<number | null>(null)
  const [saving,    setSaving]    = useState(false)
  const [error,     setError]     = useState('')
  const [success,   setSuccess]   = useState('')

  const parents = allUsers.filter(u => u.role === 'parent')
  const users   = allUsers.filter(u => u.role === 'user')

  useEffect(() => { fetchLinks() }, [])

  async function fetchLinks() {
    try {
      const r = await axios.get('/api/parent/links')
      setLinks(r.data.links)
    } catch {}
  }

  function flash(msg: string, isError = false) {
    if (isError) { setError(msg); setTimeout(() => setError(''), 4000) }
    else         { setSuccess(msg); setTimeout(() => setSuccess(''), 3000) }
  }

  async function createLink() {
    if (!selParent || !selChild) return flash('Select both a parent and a child', true)
    setSaving(true)
    try {
      await axios.post('/api/parent/link', { parent_id: selParent, child_id: selChild })
      await fetchLinks()
      flash('Parent linked to child successfully')
      setSelParent(null); setSelChild(null)
    } catch (e: any) {
      flash(e?.response?.data?.detail || 'Failed to link', true)
    } finally { setSaving(false) }
  }

  async function removeLink(childId: number, childName: string) {
    if (!window.confirm(`Remove parent link for ${childName}?`)) return
    try {
      await axios.delete(`/api/parent/link/${childId}`)
      await fetchLinks()
      flash('Link removed')
    } catch { flash('Failed to remove link', true) }
  }

  const inputBtn = (selected: boolean, color: string) => ({
    background: selected ? `${color}22` : '#0a0a1a',
    border: `1px solid ${selected ? color : '#1e1e4a'}`,
    borderRadius: 8, padding: '0.5rem 0.75rem',
    color: selected ? color : '#6868a0',
    cursor: 'pointer', fontFamily: '"Exo 2"',
    fontWeight: 700, fontSize: 13, textAlign: 'left' as const,
    transition: 'all 0.15s', width: '100%',
  })

  return (
    <div>
      <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#bf5fff', marginBottom:16 }}>
        👁 PARENT — CHILD LINKS
      </div>

      {error   && <div style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:8, padding:'0.6rem 1rem', color:'#ff2d78', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>⚠️ {error}</div>}
      {success && <div style={{ background:'#39ff1411', border:'1px solid #39ff1444', borderRadius:8, padding:'0.6rem 1rem', color:'#39ff14', fontFamily:'"Exo 2"', fontSize:13, marginBottom:'1rem' }}>✅ {success}</div>}

      {parents.length === 0 ? (
        <div style={{ background:'#ffd70011', border:'1px solid #ffd70033', borderRadius:10, padding:'1rem', fontFamily:'"Exo 2"', color:'#ffd700', fontSize:13, marginBottom:'1.5rem' }}>
          💡 No users with the <strong>parent</strong> role yet. Go to the Users tab and change a user's role to <strong>Parent</strong> first.
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, marginBottom:'1.5rem' }}>
          <div>
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>
              Select Parent *
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {parents.map(u => (
                <button key={u.id} onClick={() => setSelParent(u.id)}
                  style={inputBtn(selParent === u.id, '#bf5fff')}>
                  {selParent === u.id ? '✓ ' : ''}
                  {u.username.charAt(0).toUpperCase() + u.username.slice(1)}
                  <span style={{ fontSize:10, fontWeight:400, color:'#3a3a6a', marginLeft:4 }}>(parent)</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#5a5a8a', textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>
              Select Child *
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {users.map(u => (
                <button key={u.id} onClick={() => setSelChild(u.id)}
                  style={inputBtn(selChild === u.id, '#39ff14')}>
                  {selChild === u.id ? '✓ ' : ''}
                  {u.username.charAt(0).toUpperCase() + u.username.slice(1)}
                  <span style={{ fontSize:10, fontWeight:400, color:'#3a3a6a', marginLeft:4 }}>(user)</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {parents.length > 0 && (
        <button className="btn btn-solid-cyan" disabled={saving || !selParent || !selChild}
          onClick={createLink} style={{ marginBottom:'1.5rem' }}>
          {saving ? 'Linking…' : '🔗 Link Parent to Child'}
        </button>
      )}

      {/* Existing links */}
      {links.length > 0 && (
        <div>
          <div style={{ fontFamily:'"Press Start 2P"', fontSize:8, color:'#3a3a6a', marginBottom:10 }}>
            ACTIVE LINKS
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {links.map(l => (
              <div key={l.id} style={{
                display:'flex', alignItems:'center', justifyContent:'space-between',
                padding:'0.75rem 1rem', background:'#0a0a1a',
                borderRadius:8, border:'1px solid #1e1e4a',
              }}>
                <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                  <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#bf5fff', fontSize:15 }}>
                    {l.parent_name.charAt(0).toUpperCase() + l.parent_name.slice(1)}
                  </span>
                  <span style={{ color:'#3a3a6a', fontSize:16 }}>→</span>
                  <span style={{ fontFamily:'"Rajdhani"', fontWeight:700, color:'#39ff14', fontSize:15 }}>
                    {l.child_name.charAt(0).toUpperCase() + l.child_name.slice(1)}
                  </span>
                  <span style={{ fontFamily:'"Exo 2"', fontSize:11, color:'#3a3a6a' }}>
                    since {new Date(l.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'2-digit'})}
                  </span>
                </div>
                <button onClick={() => removeLink(l.child_id, l.child_name)}
                  style={{ background:'#ff2d7811', border:'1px solid #ff2d7844', borderRadius:6, color:'#ff2d78', fontSize:12, padding:'0.3rem 0.7rem', cursor:'pointer', fontFamily:'"Exo 2"' }}>
                  🗑 Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
