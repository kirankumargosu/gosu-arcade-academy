import { useEffect, useState, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ProgressProvider } from './hooks/useProgress'
import Header from './components/shared/Header'
import ToastStack from './components/shared/ToastStack'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
import EnglishWorld from './pages/EnglishWorld'
import MathsWorld from './pages/MathsWorld'
import ScienceWorld from './pages/ScienceWorld'
import Profile from './pages/Profile'
import AdminPanel from './pages/admin/AdminPanel'
import GuestWall from './pages/GuestWall'
import ParentDashboard from './pages/ParentDashboard'
import HistoryPage from './pages/HistoryPage'
import Leaderboard from './pages/Leaderboard'
import StudentMonitor from './pages/StudentMonitor'
import { getAllowedSubjects } from './api'
import type { Subject } from './types'

function SubjectRoute({ subject, children }: { subject: Subject; children: ReactNode }) {
  const [subjects, setSubjects] = useState<Subject[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getAllowedSubjects()
      .then(setSubjects)
      .catch(() => setError('Could not verify subject access. Please refresh the page to try again.'))
  }, [])

  if (error) return (
    <div role="alert" style={{ color:'#ff2d78', textAlign:'center', padding:'3rem 1rem' }}>{error}</div>
  )
  if (!subjects) return (
    <div style={{ color:'#00f5ff', textAlign:'center', padding:'3rem 1rem' }}>Checking subject access…</div>
  )
  if (!subjects.includes(subject)) return <Navigate to="/" replace />
  return children
}

function AppRoutes() {
  const { user, loading } = useAuth()

  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#0a0a1a' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ fontSize:48, marginBottom:16 }}>🎮</div>
        <div style={{ fontFamily:'"Press Start 2P"', fontSize:9, color:'#00f5ff', textShadow:'0 0 8px #00f5ff', animation:'pulseNeon 1.5s ease-in-out infinite' }}>
          LOADING...
        </div>
      </div>
    </div>
  )

  if (!user) return (
    <Routes>
      <Route path="*" element={<AuthPage />} />
    </Routes>
  )

  // Guest → holding page
  if (user.role === 'guest') return (
    <ProgressProvider>
      <Header />
      <Routes>
        <Route path="*" element={<GuestWall />} />
      </Routes>
    </ProgressProvider>
  )

  // Parent → parent dashboard (no ProgressProvider needed)
  if (user.role === 'parent') return (
    <Routes>
      <Route path="/parent"         element={<ParentDashboard />} />
      <Route path="/parent/history" element={<HistoryPage />} />
      <Route path="*"               element={<Navigate to="/parent" replace />} />
    </Routes>
  )

  // User or Admin → full app
  return (
    <ProgressProvider>
      <div className="scanline-overlay" />
      <Header />
      <ToastStack />
      <main>
        <Routes>
          <Route path="/"            element={<Dashboard />} />
          <Route path="/english"     element={<SubjectRoute subject="english"><EnglishWorld /></SubjectRoute>} />
          <Route path="/maths"       element={<SubjectRoute subject="maths"><MathsWorld /></SubjectRoute>} />
          <Route path="/science"     element={<SubjectRoute subject="science"><ScienceWorld /></SubjectRoute>} />
          <Route path="/profile"     element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/history"     element={<HistoryPage />} />
          <Route path="/admin"                      element={user.role === 'admin' ? <AdminPanel /> : <Navigate to="/" replace />} />
          <Route path="/admin/student/:userId"      element={user.role === 'admin' ? <StudentMonitor /> : <Navigate to="/" replace />} />
          <Route path="/admin/student/:userId/history" element={user.role === 'admin' ? <HistoryPage /> : <Navigate to="/" replace />} />
          <Route path="*"            element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </ProgressProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
