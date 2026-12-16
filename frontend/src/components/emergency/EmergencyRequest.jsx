import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock3, HeartPulse, MapPin, Phone, RefreshCw, Send, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { createEmergencyRequest, getMyEmergencyRequests } from '../../services/api'
import GlassCard from '../common/GlassCard'
import StatusBadge from '../common/StatusBadge'

const REQUEST_TYPES = [
  { value: 'AMBULANCE', label: 'Ambulance support' },
  { value: 'HOSPITAL', label: 'Hospital guidance' },
  { value: 'MEDICAL_ADVICE', label: 'Health hotline guidance' },
  { value: 'BLOOD_SUPPORT', label: 'Blood support' },
  { value: 'OTHER', label: 'Other emergency support' },
]

const LOCATION_TYPES = [
  { value: 'HOME', label: 'Home' },
  { value: 'HOSPITAL', label: 'Hospital or clinic' },
  { value: 'PUBLIC_PLACE', label: 'Public place' },
  { value: 'OTHER', label: 'Other' },
]

const STATUS_LABELS = {
  PENDING: 'Received',
  IN_PROGRESS: 'Under review',
  RESOLVED: 'Closed',
  CANCELLED: 'Cancelled',
}

function EmergencyRequest({ selectedLocation }) {
  const { accessToken, user, isAuthenticated } = useAuth()
  const [requestType, setRequestType] = useState('AMBULANCE')
  const [locationType, setLocationType] = useState('HOME')
  const [contactPhone, setContactPhone] = useState(user?.phone || '')
  const [contactConsent, setContactConsent] = useState(false)
  const [requests, setRequests] = useState([])
  const [loadingRequests, setLoadingRequests] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const isPatient = isAuthenticated && user?.role === 'PATIENT'
  const locationSummary = [
    selectedLocation.area,
    selectedLocation.upazila,
    selectedLocation.district,
    selectedLocation.division,
  ].filter(Boolean).join(', ')

  useEffect(() => {
    if (user?.phone && !contactPhone) setContactPhone(user.phone)
  }, [contactPhone, user?.phone])

  useEffect(() => {
    if (!isPatient || !accessToken) return undefined

    let active = true
    setLoadingRequests(true)
    setHistoryError('')
    getMyEmergencyRequests(accessToken)
      .then((result) => {
        if (active) setRequests(result.requests)
      })
      .catch((requestError) => {
        if (active) setHistoryError(requestError.message)
      })
      .finally(() => {
        if (active) setLoadingRequests(false)
      })
    return () => { active = false }
  }, [accessToken, isPatient, reloadKey])

  const submitRequest = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (!locationSummary) {
      setError('Choose a division, district, upazila, or service area above before submitting.')
      return
    }

    setSubmitting(true)
    try {
      const request = await createEmergencyRequest(accessToken, {
        requestType,
        division: selectedLocation.division,
        district: selectedLocation.district,
        upazila: selectedLocation.upazila,
        area: selectedLocation.area,
        locationType,
        contactPhone,
        contactPhoneConsent: contactConsent,
      })
      setRequests((current) => [request, ...current.filter((item) => item.id !== request.id)].slice(0, 20))
      setContactConsent(false)
      setSuccess('Your support request was sent for review. This does not dispatch an ambulance or emergency team.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <GlassCard as="section" aria-labelledby="emergency-request-title" className="overflow-hidden border-red-300/20 p-4 sm:p-5 lg:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-2xl border border-red-300/20 bg-red-500/10 p-2.5 text-red-100">
          <HeartPulse size={19} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-100/80">Request support</p>
          <h2 id="emergency-request-title" className="mt-1 text-xl font-bold text-white sm:text-2xl">Send a support request</h2>
          <p className="mt-1 text-sm leading-6 text-slate-300">A private request for the platform team to review. It is not a dispatch or a substitute for emergency services.</p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <a href="tel:999" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200">
          <Phone size={16} aria-hidden="true" /> Call 999 for immediate danger
        </a>
        <a href="tel:16263" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-cyan-400/10 px-4 py-2.5 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200">
          <Phone size={16} aria-hidden="true" /> Call Health Batayon 16263
        </a>
      </div>

      {!isAuthenticated && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-slate-950/25 p-4">
          <p className="text-sm text-slate-200">Sign in with a patient account to submit and track a support request.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/login" className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900">Sign in</Link>
            <Link to="/register" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-slate-100">Create account</Link>
          </div>
        </div>
      )}

      {isAuthenticated && !isPatient && (
        <p className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-500/10 p-4 text-sm text-amber-100" role="status">
          Support requests can only be submitted from a patient account. Use the emergency call options above if you need immediate help.
        </p>
      )}

      {isPatient && (
        <>
          <form onSubmit={submitRequest} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm text-slate-200">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300">What support do you need?</span>
                <select value={requestType} onChange={(event) => setRequestType(event.target.value)} className="min-h-11 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-300/50">
                  {REQUEST_TYPES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="text-sm text-slate-200">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300">Where are you?</span>
                <select value={locationType} onChange={(event) => setLocationType(event.target.value)} className="min-h-11 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-300/50">
                  {LOCATION_TYPES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-slate-950/25 p-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-300/20 bg-cyan-400/10 text-cyan-100" aria-hidden="true">
                <MapPin size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Selected broad location</p>
                <p className="mt-1 break-words text-sm text-white">{locationSummary || 'Choose a location above'}</p>
                <p className="mt-1 text-xs text-slate-400">Exact device coordinates are not sent with this request.</p>
              </div>
            </div>

            <label className="block text-sm text-slate-200">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300">Callback phone</span>
              <input
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={contactPhone}
                onChange={(event) => setContactPhone(event.target.value)}
                maxLength={30}
                required
                placeholder="+8801XXXXXXXXX"
                className="min-h-11 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-300/50"
              />
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-slate-950/25 p-3 text-sm text-slate-300">
              <input type="checkbox" checked={contactConsent} onChange={(event) => setContactConsent(event.target.checked)} required className="mt-0.5 h-4 w-4 shrink-0 accent-red-500" />
              <span>I agree that authorized support staff may use this phone number to follow up about this request.</span>
            </label>

            {error && <p className="rounded-xl border border-red-300/20 bg-red-500/10 px-3 py-2.5 text-sm text-red-100" role="alert">{error}</p>}
            {success && <p className="flex items-start gap-2 rounded-xl border border-emerald-300/20 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-100" role="status"><CheckCircle2 size={16} className="mt-0.5 shrink-0" />{success}</p>}

            <button type="submit" disabled={submitting || !contactConsent} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto">
              <Send size={15} aria-hidden="true" /> {submitting ? 'Sending request…' : 'Send support request'}
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">Your recent requests</h3>
                <p className="mt-1 text-xs text-slate-400">Status is updated by authorized staff; no live dispatch is provided.</p>
              </div>
              <button type="button" onClick={() => setReloadKey((key) => key + 1)} disabled={loadingRequests} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5 disabled:opacity-50">
                <RefreshCw size={13} className={loadingRequests ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>

            {historyError && <p className="mt-3 text-sm text-amber-200" role="alert">{historyError}</p>}
            {loadingRequests && <p className="mt-3 text-sm text-slate-400" role="status">Loading your requests…</p>}
            {!loadingRequests && !historyError && requests.length === 0 && <p className="mt-3 rounded-xl border border-white/10 bg-slate-950/20 p-3 text-sm text-slate-400">No support requests yet.</p>}
            {!loadingRequests && requests.length > 0 && (
              <ul className="mt-3 space-y-2">
                {requests.map((request) => (
                  <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/20 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">{REQUEST_TYPES.find((option) => option.value === request.requestType)?.label || request.requestType}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400"><Clock3 size={12} />{new Date(request.createdAt).toLocaleString()} · {[request.area, request.upazila, request.district, request.division].filter(Boolean).join(', ')}</p>
                    </div>
                    <StatusBadge status={request.status} label={STATUS_LABELS[request.status] || request.status} variant={request.status === 'IN_PROGRESS' ? 'info' : request.status === 'RESOLVED' ? 'success' : request.status === 'CANCELLED' ? 'neutral' : 'pending'} compact />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-cyan-300/15 bg-cyan-400/5 p-3 text-xs leading-5 text-cyan-50/80">
        <ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
        Request details and the consented callback number are only available to authorized administrators. Do not include medical details in this request.
      </div>
    </GlassCard>
  )
}

export default EmergencyRequest
