import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { appointmentsRepo, enquiriesRepo, socialRepo } from '../services/repositories'
import { localDb } from '../services/local/localDb'
import { isLocalMode } from '../config/env'
import { isOverdue } from '../utils/format'

/* Live counters for the sidebar badges and the notifications menu. */
const BadgeContext = createContext({ counts: {}, notifications: [], refresh: () => {} })

export function BadgeProvider({ children }) {
  const [state, setState] = useState({ counts: {}, notifications: [] })
  const location = useLocation()

  const refresh = useCallback(async () => {
    try {
      const [enquiries, posts, appts] = await Promise.all([
        enquiriesRepo.list(), socialRepo.list(),
        appointmentsRepo.summary().catch(() => ({ requested: 0, conflicts: 0 })),
      ])
      const fresh = enquiries.filter((q) => q.status === 'new')
      const overdue = enquiries.filter((q) => isOverdue(q))
      const approvals = posts.filter((p) => p.status === 'awaiting_approval')
      const failed = posts.filter((p) => ['partial', 'failed'].includes(p.status))
      const notifications = [
        ...fresh.slice(0, 4).map((q) => ({ id: `n-${q.id}`, kind: 'enquiry', title: `New enquiry: ${q.subject}`, at: q.createdAt, to: `/enquiries/${q.id}` })),
        ...approvals.map((p) => ({ id: `a-${p.id}`, kind: 'approval', title: 'WhatsApp Channel post needs approval', at: p.sentAt || p.createdAt, to: `/social/history/${p.id}` })),
        ...failed.map((p) => ({ id: `f-${p.id}`, kind: 'failed', title: 'A post failed on one or more platforms', at: p.sentAt || p.createdAt, to: `/social/history/${p.id}` })),
        ...(appts.requested ? [{ id: 'appts', kind: 'enquiry', title: `${appts.requested} appointment request${appts.requested > 1 ? 's' : ''} to confirm`, at: null, to: '/appointments' }] : []),
        ...(appts.conflicts ? [{ id: 'appt-conflicts', kind: 'overdue', title: `${appts.conflicts} appointment${appts.conflicts > 1 ? 's clash' : ' clashes'} with an event or blocked day`, at: null, to: '/appointments' }] : []),
        ...(overdue.length ? [{ id: 'overdue', kind: 'overdue', title: `${overdue.length} enquiries waiting more than 72 hours`, at: null, to: '/enquiries?folder=overdue' }] : []),
      ].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))
      setState({ counts: { enquiriesNew: fresh.length, approvals: approvals.length, failed: failed.length, overdue: overdue.length, appointmentsRequested: appts.requested }, notifications })
    } catch {
      /* badges are non-critical; pages show their own errors */
    }
  }, [])

  useEffect(() => { refresh() }, [refresh, location.pathname])
  useEffect(() => (isLocalMode() ? localDb.subscribe(refresh) : undefined), [refresh])

  const value = useMemo(() => ({ ...state, refresh }), [state, refresh])
  return <BadgeContext.Provider value={value}>{children}</BadgeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useBadges = () => useContext(BadgeContext)
