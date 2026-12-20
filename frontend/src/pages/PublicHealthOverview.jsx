import { useEffect, useState } from 'react'
import { HeartPulse, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useParams } from 'react-router-dom'
import GlassCard from '../components/common/GlassCard'
import { getPublicHealthOverview } from '../services/api'

const FIELD_LABELS = {
  NAME: 'Name',
  BLOOD_GROUP: 'Blood group',
  ALLERGIES: 'Allergies',
  EXISTING_CONDITIONS: 'Existing conditions',
  CURRENT_MEDICATIONS: 'Current medications',
  EMERGENCY_MEDICAL_INFO: 'Emergency medical information',
  EMERGENCY_CONTACT: 'Emergency contact',
}

function HealthField({ category, value }) {
  if (Array.isArray(value) && !value.length) return null
  if (typeof value === 'string' && !value.trim()) return null
  if (category === 'EMERGENCY_CONTACT') {
    const contactDetails = [
      value.name,
      value.relationship,
      value.phone,
    ].filter(Boolean)
    if (!contactDetails.length) return null
    return (
      <article className="rounded-2xl border border-white/10 bg-slate-950/25 p-4">
        <h2 className="text-sm font-semibold text-cyan-100">{FIELD_LABELS[category]}</h2>
        <p className="mt-2 text-base text-white">{contactDetails.join(' · ')}</p>
      </article>
    )
  }
  const displayValue = Array.isArray(value) ? value.join(', ') : value
  return (
    <article className="rounded-2xl border border-white/10 bg-slate-950/25 p-4">
      <h2 className="text-sm font-semibold text-cyan-100">{FIELD_LABELS[category] || 'Health information'}</h2>
      <p className="mt-2 whitespace-pre-wrap break-words text-base text-white">{displayValue}</p>
    </article>
  )
}

function PublicHealthOverview({ kind }) {
  const { token } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const previousTitle = document.title
    let active = true
    document.title = 'Emergency Health Overview'

    let robots = document.querySelector('meta[name="robots"]')
    const createdRobotsTag = !robots
    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.appendChild(robots)
    }
    const previousRobots = robots.content
    robots.content = 'noindex, nofollow, noarchive, nosnippet'

    let referrer = document.querySelector('meta[name="referrer"]')
    const createdReferrerTag = !referrer
    if (!referrer) {
      referrer = document.createElement('meta')
      referrer.name = 'referrer'
      document.head.appendChild(referrer)
    }
    const previousReferrer = referrer.content
    referrer.content = 'no-referrer'

    setLoading(true)
    setError('')
    setData(null)
    getPublicHealthOverview(kind, token)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      document.title = previousTitle
      if (createdRobotsTag) robots.remove()
      else robots.content = previousRobots
      if (createdReferrerTag) referrer.remove()
      else referrer.content = previousReferrer
    }
  }, [kind, token])

  const overview = data?.overview || {}
  const fields = Object.entries(overview).filter(([category]) => FIELD_LABELS[category])

  return (
    <main className="mx-auto min-h-[75vh] max-w-3xl px-3 py-8 sm:px-6 sm:py-12">
      <GlassCard className="overflow-hidden p-0">
        <header className="border-b border-cyan-300/15 bg-cyan-400/5 p-5 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl border border-cyan-300/25 bg-cyan-400/10 p-3 text-cyan-100">
              <HeartPulse size={24} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-100/80">Emergency care</p>
              <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Health overview</h1>
              <p className="mt-2 text-sm text-slate-300">
                Only information the account owner chose to share is shown here.
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2 text-xs text-emerald-100">
            <ShieldCheck size={16} aria-hidden="true" />
            Private records and medical documents are not available on this page.
          </div>
        </header>

        <div className="p-5 sm:p-8">
          {loading ? (
            <p className="rounded-xl border border-white/10 bg-slate-950/20 p-4 text-sm text-slate-300" role="status">
              Loading the health overview…
            </p>
          ) : error ? (
            <div className="rounded-2xl border border-amber-300/20 bg-amber-400/5 p-5" role="alert">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 shrink-0 text-amber-200" size={20} aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-white">Overview unavailable</h2>
                  <p className="mt-2 text-sm text-slate-300">{error}</p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {kind === 'share' && data?.expiresAt && (
                <p className="mb-4 rounded-xl border border-amber-300/20 bg-amber-400/5 p-3 text-xs text-amber-100">
                  Temporary access expires {new Date(data.expiresAt).toLocaleString()}.
                </p>
              )}
              {fields.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {fields.map(([category, value]) => (
                    <HealthField key={category} category={category} value={value} />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-white/10 bg-slate-950/20 p-4 text-sm text-slate-300">
                  The account owner has not enabled any health information for this link.
                </p>
              )}
              <p className="mt-6 border-t border-white/10 pt-4 text-xs leading-5 text-slate-400">
                This overview is for emergency reference only. Confirm critical details directly with the patient whenever possible.
              </p>
            </>
          )}
        </div>
      </GlassCard>
    </main>
  )
}

export default PublicHealthOverview
