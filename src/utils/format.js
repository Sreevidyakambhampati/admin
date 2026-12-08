const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const cx = (...p) => p.filter(Boolean).join(' ')

export function parseDate(v) {
  if (!v) return null
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

export function fmtDate(v, withYear = true) {
  const d = parseDate(v)
  if (!d) return '—'
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`
}

export function fmtDateTime(v) {
  const d = parseDate(v)
  if (!d) return '—'
  return `${fmtDate(v)}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
}

export function fmtTime(hhmm) {
  if (!hhmm) return ''
  const [h, m] = hhmm.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

export function relTime(v) {
  const d = parseDate(v)
  if (!d) return '—'
  const s = Math.round((Date.now() - d.getTime()) / 1000)
  const future = s < 0
  const a = Math.abs(s)
  const out = a < 60 ? 'just now' : a < 3600 ? `${Math.round(a / 60)} min` : a < 86400 ? `${Math.round(a / 3600)} h` : a < 86400 * 7 ? `${Math.round(a / 86400)} d` : fmtDate(v)
  if (out === 'just now' || out === fmtDate(v)) return out
  return future ? `in ${out}` : `${out} ago`
}

export const monthShort = (v) => { const d = parseDate(v); return d ? MONTHS[d.getMonth()].toUpperCase() : '' }
export const dayNum = (v) => { const d = parseDate(v); return d ? String(d.getDate()).padStart(2, '0') : '--' }

export function slugify(s = '') {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'item'
}

export function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}

export const isOverdue = (q, hours = 72) =>
  ['new', 'pending'].includes(q.status) && Date.now() - new Date(q.createdAt).getTime() > hours * 3600 * 1000

export function digitsOnly(phone = '') {
  const d = phone.replace(/\D/g, '')
  return d.length === 10 ? `91${d}` : d
}
