import { useRef, useState } from 'react'
import { Globe, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react'
import { uploadsRepo } from '../../services/repositories'
import { useToast } from './Toast'
import { cx } from '../../utils/format'

export function Photo({ src, tone = 'scene', alt = '', className = '', children }) {
  const [failed, setFailed] = useState(false)
  const show = src && !failed
  return (
    <div className={cx('relative overflow-hidden', !show && cx('ph', tone), className)}>
      {show && <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />}
      {children}
    </div>
  )
}

const glyphs = {
  instagram: (<><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" /></>),
  facebook: <path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z" />,
  youtube: <path fill="currentColor" fillRule="evenodd" d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z" />,
  x: (<><path fill="currentColor" d="M4 4h4.6l11.4 16h-4.6z" /><path d="M19.2 4 13.4 10.6M10.6 13.4 4.8 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>),
  linkedin: <path fill="currentColor" d="M4.5 9h3.3v10.5H4.5zM6.15 3.8a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zM10 9h3.2v1.5c.5-.9 1.6-1.8 3.4-1.8 3.4 0 4 2.2 4 5.1v5.7h-3.3v-5c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7v5.1H10z" />,
  whatsappChannel: (<><path d="M20.5 11.8a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.3-4.3A8.5 8.5 0 1 1 20.5 11.8z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path fill="currentColor" d="M9.2 7.8c-.3 0-.7.1-1 .5-.3.4-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.2 5 4.3 2.4.9 2.9.8 3.5.7.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4l-1.9-.9c-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.4-.5-.6-.5z" /></>),
}

export function BrandIcon({ name, size = 16, className = '' }) {
  if (name === 'website') return <Globe size={size} className={className} />
  const key = name === 'whatsapp' ? 'whatsappChannel' : name
  return <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">{glyphs[key]}</svg>
}

/** Destinations and their publishing rules. Limits shown in the UI and enforced before publishing. */
export const PLATFORMS = {
  instagram: { label: 'Instagram', bg: 'bg-[linear-gradient(45deg,#E9A23B,#D62976,#7B3FBF)]', limit: 2200, hashtags: 30, ratios: ['4:5', '1:1', '1.91:1'], needsMedia: true },
  facebook: { label: 'Facebook', bg: 'bg-[#1877F2]', limit: 63206, ratios: ['Original', '1:1', '4:5'] },
  x: { label: 'X', bg: 'bg-[#111]', limit: 280, ratios: ['16:9', '1:1'] },
  linkedin: { label: 'LinkedIn', bg: 'bg-[#0A66C2]', limit: 3000, ratios: ['1.91:1', '1:1'] },
  website: { label: 'Website Updates', bg: 'bg-maroon', limit: 5000, ratios: ['16:9'] },
  whatsappChannel: { label: 'WhatsApp Channel', bg: 'bg-[#25D366]', limit: 1024, ratios: ['Original'], needsApproval: true },
  youtube: { label: 'YouTube', bg: 'bg-[#E62117]', limit: 5000, ratios: ['16:9'] },
}
export const PUBLISH_TARGETS = ['instagram', 'facebook', 'x', 'linkedin', 'website', 'whatsappChannel']

export function PlatformIcon({ platform, size = 'md' }) {
  const meta = PLATFORMS[platform] || PLATFORMS.website
  const dims = { xs: 'h-[22px] w-[22px] rounded-md', sm: 'h-[30px] w-[30px] rounded-lg', md: 'h-10 w-10 rounded-xl' }[size]
  const icon = { xs: 12, sm: 15, md: 18 }[size]
  return <span title={meta.label} className={cx('grid flex-none place-items-center text-white', dims, meta.bg)}><BrandIcon name={platform} size={icon} /></span>
}

/** Image picker that uploads through the repository and returns a URL. */
export function ImageInput({ value, onChange, tone = 'scene', label = 'Upload image', className = '', previewClass = 'h-40', round = false }) {
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const pick = async (file) => {
    if (!file) return
    setBusy(true)
    try {
      const { url } = await uploadsRepo.uploadImage(file)
      onChange(url)
    } catch (e) {
      toast.error('Upload failed', e.message)
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div className={cx('flex items-center gap-4', className)}>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]) }}
        className="relative"
      >
        <Photo src={value} tone={tone} className={cx(previewClass, round ? 'aspect-square rounded-full' : 'rounded-lg')} />
        {busy && <div className="absolute inset-0 grid place-items-center rounded-lg bg-white/70"><Loader2 className="animate-spin text-maroon" /></div>}
      </div>
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="inline-flex h-8 items-center gap-2 rounded-lg border border-line-2 bg-white px-3 text-[12px] font-semibold shadow-xs hover:bg-canvas disabled:opacity-50">
          {value ? <Upload size={14} /> : <ImagePlus size={14} />}{value ? 'Replace' : label}
        </button>
        {value && <button type="button" onClick={() => onChange('')} className="inline-flex items-center gap-1.5 text-[12px] text-err hover:underline"><Trash2 size={13} />Remove</button>}
        <span className="text-[11px] text-mute">JPG, PNG or WEBP · drag &amp; drop works</span>
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  )
}

export const TONES = ['scene', 'person', 'warm person', 'warm scene', 'rose person', 'rose scene', 'slate scene', 'dark person']
