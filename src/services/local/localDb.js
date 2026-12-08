import seed from '../../data/seed.json'
import { buildAdminSeed } from '../../data/adminSeed'

/*
  DEMO STORAGE ONLY.
  Keeps the whole admin dataset in this browser's localStorage so the dashboard
  works without a backend. It is NOT secure, NOT shared between people or devices,
  and is limited to a few megabytes. Replace with VITE_DATA_MODE=api in production.
*/
const KEY = 'vak_admin_db_v1'
let cache = null
const listeners = new Set()

function freshDb() {
  const admin = buildAdminSeed()
  return {
    version: 1,
    profile: structuredClone(seed.profile),
    settings: structuredClone(seed.settings),
    journey: structuredClone(seed.journey),
    services: structuredClone(seed.services),
    events: structuredClone(seed.events),
    updates: structuredClone(seed.updates),
    albums: structuredClone(seed.albums),
    gallery: structuredClone(seed.gallery),
    ...admin,
  }
}

function load() {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    cache = raw ? JSON.parse(raw) : freshDb()
  } catch {
    cache = freshDb()
  }
  return cache
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify(cache)) // may throw QuotaExceededError -> surfaced by repositories
  listeners.forEach((fn) => fn())
}

export const localDb = {
  read() {
    return load()
  },
  /** Applies a mutation; rolls back if the browser refuses to store the result. */
  write(mutator) {
    const db = load()
    const backup = JSON.stringify(db)
    const result = mutator(db)
    try {
      persist()
    } catch (err) {
      cache = JSON.parse(backup)
      throw err
    }
    return result
  },
  replace(next) {
    const backup = cache
    cache = next
    try {
      persist()
    } catch (err) {
      cache = backup
      throw err
    }
  },
  reset() {
    cache = freshDb()
    persist()
  },
  sizeKb() {
    try { return Math.round((localStorage.getItem(KEY) || '').length / 1024) } catch { return 0 }
  },
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

export const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms))
export const clone = (v) => (v === undefined ? v : structuredClone(v))
export const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
