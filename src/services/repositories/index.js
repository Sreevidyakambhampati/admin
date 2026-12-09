import { env, isLocalMode } from '../../config/env'
import { http, toApiError, ApiError } from '../api/http'
import { localDb, delay, clone, uid } from '../local/localDb'
import { compressImage } from '../../utils/image'
import { slugify } from '../../utils/format'

/*
  Repository layer. Every page talks to these objects only.
  local mode -> localDb (browser storage, demo)
  api mode   -> REST endpoints on VITE_API_BASE_URL (see README for the contract)
*/

const wrap = (fn, fallback) => async (...args) => {
  try {
    return await fn(...args)
  } catch (e) {
    throw toApiError(e, fallback)
  }
}
const data = (p) => p.then((r) => r.data)
const now = () => new Date().toISOString()

function collection(name, path, { prefix = name[0], onCreate } = {}) {
  const local = {
    list: async () => { await delay(); return clone(localDb.read()[name] || []) },
    get: async (id) => {
      await delay(120)
      const item = (localDb.read()[name] || []).find((x) => x.id === id)
      if (!item) throw new ApiError('This item no longer exists.', { status: 404 })
      return clone(item)
    },
    create: async (body) => {
      await delay()
      const rec = { ...(onCreate ? onCreate(body) : body), id: uid(prefix), createdAt: now(), updatedAt: now() }
      localDb.write((db) => { db[name] = [rec, ...(db[name] || [])] })
      return clone(rec)
    },
    update: async (id, patch) => {
      await delay()
      return clone(localDb.write((db) => {
        const i = (db[name] || []).findIndex((x) => x.id === id)
        if (i < 0) throw new ApiError('This item no longer exists.', { status: 404 })
        db[name][i] = { ...db[name][i], ...patch, id, updatedAt: now() }
        return db[name][i]
      }))
    },
    remove: async (id) => { await delay(); localDb.write((db) => { db[name] = (db[name] || []).filter((x) => x.id !== id) }) },
    removeMany: async (ids) => { await delay(); localDb.write((db) => { db[name] = (db[name] || []).filter((x) => !ids.includes(x.id)) }) },
    updateMany: async (ids, patch) => {
      await delay()
      localDb.write((db) => { db[name] = (db[name] || []).map((x) => (ids.includes(x.id) ? { ...x, ...patch, updatedAt: now() } : x)) })
    },
    replaceAll: async (items) => { await delay(); localDb.write((db) => { db[name] = items }) },
  }
  const api = {
    list: () => data(http.get(path)),
    get: (id) => data(http.get(`${path}/${id}`)),
    create: (body) => data(http.post(path, body)),
    update: (id, patch) => data(http.put(`${path}/${id}`, patch)),
    remove: (id) => http.delete(`${path}/${id}`).then(() => undefined),
    removeMany: (ids) => http.post(`${path}/bulk-delete`, { ids }).then(() => undefined),
    updateMany: (ids, patch) => http.patch(`${path}/bulk`, { ids, patch }).then(() => undefined),
    replaceAll: (items) => http.put(`${path}/order`, { ids: items.map((x) => x.id) }).then(() => undefined),
  }
  const impl = isLocalMode() ? local : api
  return Object.fromEntries(Object.entries(impl).map(([k, fn]) => [k, wrap(fn)]))
}

function singleton(name, path) {
  const local = {
    get: async () => { await delay(150); return clone(localDb.read()[name]) },
    update: async (patch) => { await delay(); return clone(localDb.write((db) => { db[name] = { ...db[name], ...patch }; return db[name] })) },
  }
  const api = { get: () => data(http.get(path)), update: (patch) => data(http.put(path, patch)) }
  const impl = isLocalMode() ? local : api
  return { get: wrap(impl.get), update: wrap(impl.update) }
}

export const profileRepo = singleton('profile', '/admin/profile')
export const settingsRepo = singleton('settings', '/admin/settings')
export const journeyRepo = collection('journey', '/admin/journey')
export const servicesRepo = collection('services', '/admin/services')
export const eventsRepo = collection('events', '/admin/events', { onCreate: (b) => ({ ...b, slug: b.slug || slugify(b.title) }) })
export const updatesRepo = collection('updates', '/admin/updates', { onCreate: (b) => ({ ...b, slug: b.slug || slugify(b.title) }) })
export const galleryRepo = collection('gallery', '/admin/gallery')
export const albumsRepo = collection('albums', '/admin/albums')
const adminsBase = collection('admins', '/admin/users', { prefix: 'adm' })
export const adminsRepo = {
  ...adminsBase,
  /** api: returns the user plus a one-time set-password link (also emailed when SMTP is configured). */
  newLink: wrap(async (id) => {
    if (isLocalMode()) throw new ApiError('Sign-in links need the backend.')
    return data(http.post(`/admin/users/${id}/invite-link`))
  }),
  resetMfa: wrap(async (id) => {
    if (isLocalMode()) throw new ApiError('Two-step verification is managed by the backend.')
    return data(http.post(`/admin/users/${id}/reset-mfa`))
  }),
}

const socialAccountsBase = collection('socialAccounts', '/admin/social/accounts')
export const socialAccountsRepo = {
  ...socialAccountsBase,
  /** api: { publishMode: 'simulate' | 'live' } */
  mode: wrap(async () => (isLocalMode() ? { publishMode: 'demo' } : data(http.get('/admin/social/accounts/mode')))),
  /** api: returns { account, simulated }. Real OAuth needs platform developer apps; the server answers 501 until then. */
  connect: wrap(async (id) => {
    if (isLocalMode()) return { account: await socialAccountsBase.update(id, { status: 'connected', connectedAt: now() }), simulated: true }
    return data(http.post(`/admin/social/accounts/${id}/connect`))
  }),
  disconnect: wrap(async (id) => {
    if (isLocalMode()) return socialAccountsBase.update(id, { status: 'not_connected', connectedAt: null })
    return data(http.post(`/admin/social/accounts/${id}/disconnect`))
  }),
}

/* ---------------- Enquiries ---------------- */
const enquiriesBase = collection('enquiries', '/admin/enquiries')
export const enquiriesRepo = {
  ...enquiriesBase,
  create: wrap(async (body) => {
    if (!isLocalMode()) return data(http.post('/admin/enquiries', body))
    const ref = `VAK-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 100000)).padStart(5, '0')}`
    return enquiriesBase.create({ ...body, ref, status: 'new', notes: [], activity: [{ at: now(), text: 'Logged manually by the team' }] })
  }),
  /** Updates fields and appends an activity entry describing the change. */
  change: wrap(async (id, patch, activityText) => {
    if (!isLocalMode()) return data(http.patch(`/admin/enquiries/${id}`, patch))
    await delay(150)
    return clone(localDb.write((db) => {
      const q = db.enquiries.find((x) => x.id === id)
      if (!q) throw new ApiError('This enquiry no longer exists.', { status: 404 })
      Object.assign(q, patch, { updatedAt: now() })
      if (activityText) q.activity = [...(q.activity || []), { at: now(), text: activityText }]
      return q
    }))
  }),
  /** api: downloads the visitor's attachment (authenticated), then saves it in the browser. */
  downloadAttachment: wrap(async (q) => {
    if (isLocalMode()) throw new ApiError('Attachments are stored by the backend. Demo mode keeps only the file name.')
    const res = await http.get(`/admin/enquiries/${q.id}/attachment`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = q.attachmentName || 'attachment'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }, 'The attachment could not be downloaded.'),
  addNote: wrap(async (id, text, author) => {
    if (!isLocalMode()) return data(http.post(`/admin/enquiries/${id}/notes`, { text }))
    await delay(150)
    return clone(localDb.write((db) => {
      const q = db.enquiries.find((x) => x.id === id)
      if (!q) throw new ApiError('This enquiry no longer exists.', { status: 404 })
      q.notes = [...(q.notes || []), { id: uid('n'), author, text, at: now() }]
      q.updatedAt = now()
      return q
    }))
  }),
}

/* ---------------- Appointments (backend only) ---------------- */
const needsApi = () => { throw new ApiError('Appointments need the backend. Set VITE_DATA_MODE=api.') }
const apiOnly = (fn, fallback) => wrap(async (...args) => (isLocalMode() ? needsApi() : fn(...args)), fallback)
export const appointmentsRepo = {
  list: apiOnly((params = {}) => data(http.get('/admin/appointments', { params }))),
  get: apiOnly((id) => data(http.get(`/admin/appointments/${id}`))),
  /** patch: { status?, date?, slot?, adminNote?, statusMessage? } — the server records activity. */
  change: apiOnly((id, patch) => data(http.patch(`/admin/appointments/${id}`, patch))),
  availability: apiOnly((month) => data(http.get('/admin/appointments/availability', { params: { month } }))),
  slots: apiOnly((date) => data(http.get('/public/appointments/slots', { params: { date } }))),
  summary: wrap(async () => (isLocalMode() ? { requested: 0, conflicts: 0, upcoming: 0 } : data(http.get('/admin/appointments/summary')))),
  onDate: wrap(async (date) => (isLocalMode() ? { date, count: 0 } : data(http.get('/admin/appointments/on-date', { params: { date } })))),
  settings: apiOnly(() => data(http.get('/admin/appointments/settings'))),
  saveSettings: apiOnly((s) => data(http.put('/admin/appointments/settings', s))),
  blockedDates: apiOnly(() => data(http.get('/admin/appointments/blocked-dates'))),
  block: apiOnly((date, reason) => data(http.post('/admin/appointments/blocked-dates', { date, reason }))),
  unblock: apiOnly((id) => http.delete(`/admin/appointments/blocked-dates/${id}`).then(() => undefined)),
}

/* ---------------- Uploads ---------------- */
export const uploadsRepo = {
  /** Returns a URL for the uploaded image. Local mode stores a compressed data URL in the browser. */
  uploadImage: wrap(async (file, { maxSize = 1600 } = {}) => {
    if (!file?.type?.startsWith('image/')) throw new ApiError('Choose an image file (JPG, PNG or WEBP).')
    if (file.size > 15 * 1024 * 1024) throw new ApiError('Images must be smaller than 15 MB.')
    if (isLocalMode()) return { url: await compressImage(file, maxSize), name: file.name }
    const fd = new FormData()
    fd.append('file', file)
    return data(http.post('/admin/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } }))
  }, 'The image could not be uploaded.'),
}

/* ---------------- Social publishing ---------------- */
const postsBase = collection('socialPosts', '/admin/social/posts', { prefix: 'p' })

function simulateResults(post) {
  // DEMO: no request is sent to any social platform. Results are simulated so the workflow can be explored.
  const accounts = localDb.read().socialAccounts
  const results = {}
  post.platforms.forEach((p) => {
    if (p === 'website') return (results[p] = { status: 'published', at: now(), message: 'Published to Website Updates.' })
    if (p === 'whatsappChannel') return (results[p] = { status: 'awaiting_approval', at: now(), message: 'Waiting for a Super Admin to approve.' })
    const acc = accounts.find((a) => a.platform === p)
    results[p] = acc?.status === 'connected'
      ? { status: 'published', at: now(), message: 'Simulated in demo mode — nothing was posted.' }
      : { status: 'failed', at: now(), message: 'Account is not connected. Reconnect it in Social Media, then retry.' }
  })
  return results
}

function overallStatus(results, platforms) {
  const s = platforms.map((p) => results[p]?.status)
  if (s.some((x) => x === 'awaiting_approval')) return 'awaiting_approval'
  if (s.some((x) => x === 'approved')) return 'approved' // approved, waiting for the manual WhatsApp hand-off
  if (s.some((x) => x === 'changes_requested')) return 'changes_requested'
  if (s.every((x) => x === 'published')) return 'published'
  if (s.some((x) => x === 'published')) return 'partial'
  return 'failed'
}

function websiteUpdateFrom(post) {
  const title = post.custom?.website?.title || post.caption.split(/[.!?\n]/)[0].slice(0, 90) || 'Update'
  return {
    id: uid('u'), slug: `${slugify(title)}-${Date.now().toString(36).slice(-4)}`, title, category: post.custom?.website?.category || 'Announcement',
    status: 'published', important: false, publishAt: now(), imageUrl: post.mediaUrl || '', tone: post.mediaTone || 'scene',
    summary: (post.custom?.website?.caption || post.caption).slice(0, 180), body: post.custom?.website?.caption || post.caption, createdAt: now(), updatedAt: now(),
  }
}

export const socialRepo = {
  ...postsBase,
  saveDraft: wrap(async (post) => {
    const body = { ...post, status: 'draft', results: {} }
    if (!isLocalMode()) return post.id ? data(http.put(`/admin/social/posts/${post.id}`, body)) : data(http.post('/admin/social/posts', body))
    return post.id ? postsBase.update(post.id, body) : postsBase.create(body)
  }),
  schedule: wrap(async (post, scheduledAt) => {
    const body = { ...post, status: 'scheduled', scheduledAt, results: {} }
    if (!isLocalMode()) return data(http.post('/admin/social/posts/schedule', body))
    return post.id ? postsBase.update(post.id, body) : postsBase.create(body)
  }),
  publish: wrap(async (post, author) => {
    if (!isLocalMode()) return data(http.post('/admin/social/posts/publish', post))
    await delay(900)
    const results = simulateResults(post)
    const rec = { ...post, results, status: overallStatus(results, post.platforms), sentAt: now(), createdBy: author }
    const saved = post.id ? await postsBase.update(post.id, rec) : await postsBase.create(rec)
    if (post.platforms.includes('website')) localDb.write((db) => { db.updates = [websiteUpdateFrom(post), ...db.updates] })
    return saved
  }),
  retry: wrap(async (id, platform) => {
    if (!isLocalMode()) return data(http.post(`/admin/social/posts/${id}/retry`, { platform }))
    await delay(700)
    return clone(localDb.write((db) => {
      const p = db.socialPosts.find((x) => x.id === id)
      const acc = db.socialAccounts.find((a) => a.platform === platform)
      p.results[platform] = acc?.status === 'connected'
        ? { status: 'published', at: now(), message: 'Simulated retry in demo mode — nothing was posted.' }
        : { status: 'failed', at: now(), message: 'Account is still not connected. Reconnect it in Social Media.' }
      p.status = overallStatus(p.results, p.platforms)
      return p
    }))
  }),
  /** WhatsApp Channel posts need Super Admin approval, then a manual hand-off to the official channel. */
  approveWhatsapp: wrap(async (id, approver) => {
    if (!isLocalMode()) return data(http.post(`/admin/social/posts/${id}/whatsapp/approve`))
    await delay(300)
    return clone(localDb.write((db) => {
      const p = db.socialPosts.find((x) => x.id === id)
      p.results.whatsappChannel = { status: 'approved', at: now(), message: `Approved by ${approver}. Copy the post and publish it in the official channel.` }
      p.status = overallStatus(p.results, p.platforms)
      return p
    }))
  }),
  rejectWhatsapp: wrap(async (id, reason) => {
    if (!isLocalMode()) return data(http.post(`/admin/social/posts/${id}/whatsapp/reject`, { reason }))
    await delay(300)
    return clone(localDb.write((db) => {
      const p = db.socialPosts.find((x) => x.id === id)
      p.results.whatsappChannel = { status: 'changes_requested', at: now(), message: reason || 'Changes requested.' }
      p.status = overallStatus(p.results, p.platforms)
      return p
    }))
  }),
  markWhatsappPosted: wrap(async (id) => {
    if (!isLocalMode()) return data(http.post(`/admin/social/posts/${id}/whatsapp/posted`))
    await delay(200)
    return clone(localDb.write((db) => {
      const p = db.socialPosts.find((x) => x.id === id)
      p.results.whatsappChannel = { status: 'published', at: now(), message: 'Posted to the official WhatsApp Channel by the team.' }
      p.status = overallStatus(p.results, p.platforms)
      return p
    }))
  }),
}

/* ---------------- Content export / import (local mode bridge to the public site) ---------------- */
export const contentRepo = {
  /** Builds the exact JSON the public website reads from /data/content.json. */
  exportPublic: wrap(async () => {
    if (!isLocalMode()) return data(http.get('/public/site'))
    const db = localDb.read()
    const strip = (list) => list.map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest)
    return {
      version: 1,
      generatedAt: now(),
      profile: db.profile,
      settings: db.settings,
      journey: strip(db.journey),
      services: strip(db.services),
      events: strip(db.events.filter((e) => e.status === 'published')),
      updates: strip(db.updates.filter((u) => u.status !== 'draft')),
      albums: db.albums,
      gallery: strip(db.gallery),
    }
  }),
  importPublic: wrap(async (json) => {
    if (!isLocalMode()) throw new ApiError('Import is only available in local demo mode.')
    const required = ['profile', 'settings', 'journey', 'services', 'events', 'updates', 'gallery']
    const missing = required.filter((k) => !(k in (json || {})))
    if (missing.length) throw new ApiError(`This file is missing: ${missing.join(', ')}.`)
    localDb.write((db) => {
      required.forEach((k) => { db[k] = json[k] })
      db.albums = json.albums || db.albums
    })
  }),
  resetDemo: wrap(async () => {
    if (!isLocalMode()) throw new ApiError('Reset is only available in local demo mode.')
    localDb.reset()
  }),
  storageKb: () => (isLocalMode() ? localDb.sizeKb() : null),
}

export const dataModeLabel = () => (isLocalMode() ? 'Local demo data' : `API · ${env.apiBaseUrl}`)
