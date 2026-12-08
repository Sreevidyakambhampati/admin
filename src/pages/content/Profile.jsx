import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ExternalLink, Link2, RotateCcw, Save } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { PageHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, FormSection, Input, Textarea } from '../../components/ui/Form'
import { ErrorState, PageLoading } from '../../components/ui/Feedback'
import { ImageInput, Photo } from '../../components/ui/Media'
import { useToast } from '../../components/ui/Toast'
import { useAsync } from '../../utils/useAsync'
import { useUnsavedWarning } from '../../utils/useUnsaved'
import { useAuth } from '../../auth/AuthContext'
import { profileRepo } from '../../services/repositories'
import { publicUrl } from '../../config/env'

const schema = z.object({
  nameEn: z.string().trim().min(2, { error: 'Name is required.' }).max(80),
  nameTe: z.string().trim().max(80),
  designation: z.string().trim().max(120),
  tagline: z.string().trim().max(140, { error: 'Keep the tagline under 140 characters.' }),
  taglineTe: z.string().trim().max(140),
  intro: z.string().trim().max(400),
  shortBio: z.string().trim().max(900),
  quote: z.string().trim().max(240),
  portraitUrl: z.string(),
  coverUrl: z.string(),
  email: z.union([z.literal(''), z.email({ error: 'Enter a valid email or leave it empty.' })]),
  whatsapp: z.string().trim().refine((v) => !v || /^\+?[\d\s-]{10,16}$/.test(v), { error: 'Enter a valid phone number or leave it empty.' }),
  address: z.string().trim().max(240),
  responseTime: z.string().trim().max(120),
  stats: z.array(z.object({ label: z.string().trim().max(40), value: z.string().trim().max(20) })),
})

const pick = (p) => Object.fromEntries(Object.keys(schema.shape).map((k) => [k, p[k] ?? (k === 'stats' ? [] : '')]))

export default function Profile() {
  const toast = useToast()
  const { can } = useAuth()
  const { status, data, error, reload, setData } = useAsync(() => profileRepo.get())
  const form = useForm({ resolver: zodResolver(schema), defaultValues: pick({}) })
  const { register, control, handleSubmit, reset, watch, formState: { errors, isDirty, isSubmitting } } = form
  const { fields } = useFieldArray({ control, name: 'stats' })
  useUnsavedWarning(isDirty)

  useEffect(() => { if (data) reset(pick(data)) }, [data, reset])

  const onSubmit = async (values) => {
    try {
      const saved = await profileRepo.update(values)
      setData(saved)
      toast.success('Profile saved', 'Export content.json (Settings → Data) to publish it on the website.')
    } catch (e) {
      toast.error('Could not save profile', e.message)
    }
  }

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const v = watch()
  const readOnly = !can('editContent')

  return (
    <Page>
      <PageHeader
        title="Profile"
        description="Name, introduction, photos and contact details shown across the public website."
        actions={<>
          {publicUrl('/about') && <Button href={publicUrl('/about')} icon={ExternalLink}>View on site</Button>}
          <Button icon={RotateCcw} onClick={() => reset(pick(data))} disabled={!isDirty}>Discard</Button>
          <Button variant="primary" icon={Save} loading={isSubmitting} disabled={!isDirty || readOnly} onClick={handleSubmit(onSubmit, () => toast.error('Please fix the highlighted fields'))}>Save changes</Button>
        </>}
      />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
          <FormSection title="Identity" description="How her name and role appear in the header, hero and footer.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name (English)" htmlFor="nameEn" error={errors.nameEn?.message}><Input id="nameEn" error={errors.nameEn} {...register('nameEn')} /></Field>
              <Field label="Name (Telugu)" htmlFor="nameTe"><Input id="nameTe" className="font-telugu" {...register('nameTe')} /></Field>
              <Field label="Designation" hint="optional" htmlFor="designation" className="sm:col-span-2"><Input id="designation" placeholder="Only verified titles" {...register('designation')} /></Field>
              <Field label="Tagline (English)" htmlFor="tagline" error={errors.tagline?.message} aside={`${v.tagline?.length || 0}/140`}><Input id="tagline" error={errors.tagline} {...register('tagline')} /></Field>
              <Field label="Tagline (Telugu)" htmlFor="taglineTe"><Input id="taglineTe" className="font-telugu" {...register('taglineTe')} /></Field>
            </div>
          </FormSection>

          <FormSection title="Photos">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Portrait"><Controller control={control} name="portraitUrl" render={({ field }) => <ImageInput value={field.value} onChange={field.onChange} tone="person" previewClass="h-28 w-24" />} /></Field>
              <Field label="Cover image"><Controller control={control} name="coverUrl" render={({ field }) => <ImageInput value={field.value} onChange={field.onChange} tone="dark person" previewClass="h-24 w-36" />} /></Field>
            </div>
          </FormSection>

          <FormSection title="Introduction" description="Short text used on the home page. The full biography lives in About & Journey.">
            <div className="flex flex-col gap-4">
              <Field label="Hero introduction" htmlFor="intro" aside={`${v.intro?.length || 0}/400`} error={errors.intro?.message}><Textarea id="intro" rows={3} {...register('intro')} /></Field>
              <Field label="Short biography" htmlFor="shortBio" aside={`${v.shortBio?.length || 0}/900`} error={errors.shortBio?.message}><Textarea id="shortBio" rows={5} {...register('shortBio')} /></Field>
              <Field label="Quote" hint="her own words only" htmlFor="quote"><Textarea id="quote" rows={2} {...register('quote')} /></Field>
            </div>
          </FormSection>

          <FormSection title="Highlights" description="Up to three figures on the home page. Leave a value empty to hide it. Use verified numbers only.">
            <div className="grid gap-3 sm:grid-cols-3">
              {fields.map((f, i) => (
                <div key={f.id} className="flex flex-col gap-2 rounded-lg border border-line p-3">
                  <Input placeholder="Value, e.g. 120+" {...register(`stats.${i}.value`)} />
                  <Input placeholder="Label" {...register(`stats.${i}.label`)} />
                </div>
              ))}
            </div>
          </FormSection>

          <FormSection title="Public contact details" description="Shown on the Connect page and footer.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Office email" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" error={errors.email} {...register('email')} /></Field>
              <Field label="WhatsApp (office number)" htmlFor="whatsapp" error={errors.whatsapp?.message}><Input id="whatsapp" placeholder="+91 …" error={errors.whatsapp} {...register('whatsapp')} /></Field>
              <Field label="Office address" htmlFor="address" className="sm:col-span-2"><Textarea id="address" rows={2} {...register('address')} /></Field>
              <Field label="Response time note" htmlFor="responseTime" className="sm:col-span-2"><Input id="responseTime" placeholder="e.g. We aim to reply within 3 working days." {...register('responseTime')} /></Field>
            </div>
            <Link to="/social/accounts" className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-maroon hover:underline"><Link2 size={13} />Social media links are managed in Social Accounts</Link>
          </FormSection>
        </fieldset>

        <aside className="xl:sticky xl:top-[78px] xl:self-start">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-mute uppercase">Live preview</p>
          <div className="overflow-hidden rounded-xl border border-line bg-ivory shadow-xs">
            <Photo src={v.coverUrl} tone="dark person" className="h-28" />
            <div className="-mt-12 px-5 pb-5">
              <Photo src={v.portraitUrl} tone="person" className="h-24 w-24 rounded-full border-4 border-ivory" />
              <p className="mt-2 text-[10.5px] font-semibold tracking-[0.18em] text-burg uppercase">{v.designation || 'Designation'}</p>
              <h3 className="font-serif text-[28px] leading-tight font-semibold text-maroon">{v.nameEn || 'Name'}</h3>
              {v.nameTe && <p className="font-telugu text-[13px] text-mute">{v.nameTe}</p>}
              <p className="mt-2 text-[12.5px] text-[#4A454B] italic">{v.tagline}</p>
              <p className="mt-3 line-clamp-4 text-[12px] text-mute">{v.intro}</p>
              {v.stats?.some((s) => s.value) && (
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
                  {v.stats.filter((s) => s.value).map((s, i) => <div key={i}><b className="font-serif text-[20px] text-maroon">{s.value}</b><p className="text-[10px] text-mute">{s.label}</p></div>)}
                </div>
              )}
            </div>
          </div>
        </aside>
      </form>
    </Page>
  )
}
