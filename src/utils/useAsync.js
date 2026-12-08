import { useCallback, useEffect, useRef, useState } from 'react'

/** Runs an async loader and tracks loading / error / data. `reload()` re-runs it. */
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null })
  const alive = useRef(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps)

  const reload = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setState((s) => ({ ...s, status: s.data ? 'refreshing' : 'loading', error: null }))
    try {
      const data = await run()
      if (alive.current) setState({ status: 'ready', data, error: null })
      return data
    } catch (error) {
      if (alive.current) setState((s) => ({ status: 'error', data: s.data, error }))
      return undefined
    }
  }, [run])

  useEffect(() => {
    alive.current = true
    reload()
    return () => { alive.current = false }
  }, [reload])

  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), [])

  return { ...state, loading: state.status === 'loading', reload, setData }
}
