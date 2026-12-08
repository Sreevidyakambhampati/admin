// Holds the current session. "Remember me" uses localStorage; otherwise sessionStorage (cleared when the tab closes).
// Production note: prefer an httpOnly, Secure, SameSite cookie issued by the backend (VITE_API_WITH_CREDENTIALS=true),
// which JavaScript cannot read. Bearer tokens in web storage are readable by any script on the page.
const KEY = 'vak_admin_session'

function safe(fn, fallback = null) {
  try { return fn() } catch { return fallback }
}

export const tokenStore = {
  get() {
    const raw = safe(() => sessionStorage.getItem(KEY)) || safe(() => localStorage.getItem(KEY))
    if (!raw) return null
    const s = safe(() => JSON.parse(raw))
    if (!s || (s.expiresAt && Date.now() > s.expiresAt)) {
      this.clear()
      return null
    }
    return s
  },
  set(session, remember) {
    this.clear()
    const raw = JSON.stringify(session)
    safe(() => (remember ? localStorage : sessionStorage).setItem(KEY, raw))
  },
  clear() {
    safe(() => sessionStorage.removeItem(KEY))
    safe(() => localStorage.removeItem(KEY))
  },
}
