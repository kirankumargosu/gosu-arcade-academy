import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { getProgress } from '../api'
import axios from 'axios'
import type { Progress, BadgeDef } from '../types'

interface ToastItem {
  id:      number
  type:    'xp' | 'coin' | 'badge' | 'level' | 'reward'
  message: string
  icon:    string
}

interface ProgressCtx {
  progress:     Progress | null
  loading:      boolean
  refresh:      () => void
  toasts:       ToastItem[]
  showReward:   (xp: number, coins: number, newBadges: string[], newLevel?: boolean, streakRecovered?: boolean) => void
  dismissToast: (id: number) => void
}

const Ctx = createContext<ProgressCtx | null>(null)
let toastId = 0

function authHeaders() {
  const token = localStorage.getItem('gosu_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [loading,  setLoading]  = useState(true)
  const [toasts,   setToasts]   = useState<ToastItem[]>([])

  const refresh = useCallback(async () => {
    try {
      const p = await getProgress()
      setProgress(p)
    } catch { /* silent */ }
    finally { setLoading(false) }
  }, [])

  const addToast = (type: ToastItem['type'], message: string, icon: string, duration = 4000) => {
    const id = ++toastId
    setToasts(t => [...t, { id, type, message, icon }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), duration)
  }

  // Check for pending admin rewards on mount
  useEffect(() => {
    refresh()
    axios.get('/api/rewards/pending', { headers: authHeaders() })
      .then(res => {
        const rewards = res.data.rewards
        if (!rewards?.length) return
        // Stagger the toasts so they don't all fire at once
        rewards.forEach((r: any, i: number) => {
          setTimeout(() => {
            if (r.message) {
              addToast('reward', `🎁 ${r.message}`, '🎁', 6000)
            }
            if (r.xp > 0)    addToast('xp',   `+${r.xp} XP (Admin reward!)`, '⚡', 5000)
            if (r.coins > 0) addToast('coin', `+${r.coins} 🪙 (Admin reward!)`, '🪙', 5000)
            if (r.badge_id)  addToast('badge', `Badge unlocked: ${r.badge_id}`, '🏅', 5000)
          }, i * 600)
        })
        // Refresh progress after rewards applied
        setTimeout(() => refresh(), rewards.length * 600 + 500)
      })
      .catch(() => {})
  }, [])

  const showReward = (xp: number, coins: number, newBadges: string[], newLevel = false, streakRecovered = false) => {
    if (streakRecovered) addToast('reward', '🛡️ Streak Saved!', '🛡️', 5000)
    if (xp > 0)    addToast('xp',    `+${xp} XP`,  '⚡')
    if (coins > 0) addToast('coin',  `+${coins} 🪙`, '🪙')
    if (newLevel)  addToast('level', 'LEVEL UP!',    '🎉')
    newBadges.forEach(bid => {
      const b = progress?.all_badges.find((x: BadgeDef) => x.id === bid)
      if (b) addToast('badge', `Badge: ${b.label}`, b.icon)
    })
    refresh()
  }

  const dismissToast = (id: number) => setToasts(t => t.filter(x => x.id !== id))

  return (
    <Ctx.Provider value={{ progress, loading, refresh, toasts, showReward, dismissToast }}>
      {children}
    </Ctx.Provider>
  )
}

export function useProgress() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useProgress must be inside ProgressProvider')
  return ctx
}
