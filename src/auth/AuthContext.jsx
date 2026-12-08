import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import * as auth from './authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => auth.getSession())

  useEffect(() => {
    const onExpired = () => setSession(null)
    window.addEventListener('auth:expired', onExpired)
    // Re-check expiry every minute so an idle tab signs out on time.
    const t = setInterval(() => setSession((s) => (s ? auth.getSession() : s)), 60000)
    return () => {
      window.removeEventListener('auth:expired', onExpired)
      clearInterval(t)
    }
  }, [])

  const completeLogin = useCallback((s) => setSession(s), [])
  const signOut = useCallback(async () => {
    await auth.logout()
    setSession(null)
  }, [])

  const value = useMemo(() => ({
    session,
    user: session?.user || null,
    isDemo: session?.mode === 'demo',
    completeLogin,
    signOut,
    can: (perm) => auth.can(session?.user, perm),
  }), [session, completeLogin, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export function RequireAuth({ children }) {
  const { session } = useAuth()
  const location = useLocation()
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}
