import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import axios from 'axios'

interface AuthUser {
  id:       number
  username: string
  role:     'admin' | 'user' | 'parent' | 'guest'
  school_year: number
}

interface AuthCtx {
  user:     AuthUser | null
  token:    string | null
  loading:  boolean
  login:    (username: string, password: string) => Promise<void>
  register: (username: string, password: string) => Promise<void>
  logout:   () => void
}

const Ctx = createContext<AuthCtx | null>(null)

// Set axios header immediately — called before any setState so
// subsequent API calls in child components always have the token
function applyToken(t: string) {
  axios.defaults.headers.common['Authorization'] = `Bearer ${t}`
}

function clearToken() {
  delete axios.defaults.headers.common['Authorization']
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,    setUser]    = useState<AuthUser | null>(null)
  const [token,   setToken]   = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Restore session from localStorage on mount
  useEffect(() => {
    const t = localStorage.getItem('gosu_token')
    const u = localStorage.getItem('gosu_user')
    if (t && u) {
      applyToken(t)   // set header FIRST before any renders
      setToken(t)
      setUser(JSON.parse(u))
    }
    setLoading(false)
  }, [])

  const persist = (t: string, u: AuthUser) => {
    // 1. Set axios header immediately
    applyToken(t)
    // 2. Persist to localStorage
    localStorage.setItem('gosu_token', t)
    localStorage.setItem('gosu_user', JSON.stringify(u))
    // 3. Update React state (triggers re-render + child mounts)
    setToken(t)
    setUser(u)
  }

  const login = async (username: string, password: string) => {
    const res = await axios.post('/api/auth/login/json', { username, password })
    persist(res.data.access_token, res.data.user)
  }

  const register = async (username: string, password: string) => {
    const res = await axios.post('/api/auth/register', { username, password })
    persist(res.data.access_token, res.data.user)
  }

  const logout = () => {
    clearToken()
    localStorage.removeItem('gosu_token')
    localStorage.removeItem('gosu_user')
    setToken(null)
    setUser(null)
  }

  return (
    <Ctx.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </Ctx.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
