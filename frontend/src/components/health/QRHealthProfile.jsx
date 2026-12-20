import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { Check, Download, Printer, QrCode, RefreshCw, Shield, ShieldOff, Trash2 } from 'lucide-react'
import GlassCard from '../common/GlassCard'
import {
  createTemporaryHealthShare,
  generateHealthQr,
  getHealthQr,
  getTemporaryHealthShares,
  revokeHealthQr,
  revokeTemporaryHealthShare,
  updateHealthQrSettings,
  PUBLIC_APP_URL,
} from '../../services/api'

const DEFAULT_SETTINGS = {
  showName: false,
  showBloodGroup: false,
  showAllergies: false,
  showExistingConditions: false,
  showCurrentMedications: false,
  showEmergencyContact: false,
  showEmergencyMedicalInfo: false,
}

const PRIVACY_OPTIONS = [
  ['showName', 'Display name'],
  ['showBloodGroup', 'Blood group'],
  ['showAllergies', 'Allergies'],
  ['showExistingConditions', 'Existing conditions'],
  ['showCurrentMedications', 'Current medications'],
  ['showEmergencyContact', 'Emergency contact'],
  ['showEmergencyMedicalInfo', 'Emergency medical information'],
]

const TEMPORARY_OPTIONS = [
  ['NAME', 'Display name'],
  ['BLOOD_GROUP', 'Blood group'],
  ['ALLERGIES', 'Allergies'],
  ['EXISTING_CONDITIONS', 'Existing conditions'],
  ['CURRENT_MEDICATIONS', 'Current medications'],
  ['EMERGENCY_CONTACT', 'Emergency contact'],
  ['EMERGENCY_MEDICAL_INFO', 'Emergency medical information'],
]

const EXPIRY_DURATIONS = {
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
}

const buttonClass = 'inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-50'
const fieldClass = 'h-10 rounded-xl border border-white/10 bg-slate-950/40 px-3 text-sm text-white'

function QRHealthProfile({ accessToken, healthId }) {
  const [qr, setQr] = useState({ status: 'NOT_GENERATED', settings: DEFAULT_SETTINGS })
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [qrToken, setQrToken] = useState('')
  const [qrImage, setQrImage] = useState('')
  const [temporaryShares, setTemporaryShares] = useState([])
  const [selectedCategories, setSelectedCategories] = useState([])
  const [expiresIn, setExpiresIn] = useState('24h')
  const [consentConfirmed, setConsentConfirmed] = useState(false)
  const [temporaryLink, setTemporaryLink] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const qrUrl = useMemo(
    () => qrToken ? `${PUBLIC_APP_URL}/health/qr/${qrToken}` : '',
    [qrToken],
  )

  useEffect(() => {
    let active = true
    Promise.all([getHealthQr(accessToken), getTemporaryHealthShares(accessToken)])
      .then(([qrResult, shares]) => {
        if (!active) return
        setQr(qrResult)
        setSettings({ ...DEFAULT_SETTINGS, ...qrResult.settings })
        setTemporaryShares(shares)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [accessToken])

  useEffect(() => {
    let active = true
    if (!qrUrl) {
      setQrImage('')
      return undefined
    }
    QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 420,
      color: { dark: '#082f49', light: '#ffffff' },
    })
      .then((image) => {
        if (active) setQrImage(image)
      })
      .catch((generationError) => {
        if (active) setError(`Unable to render the QR image: ${generationError.message}`)
      })
    return () => {
      active = false
    }
  }, [qrUrl])

  const runAction = async (action, successMessage) => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await action()
      if (result?.status && result?.settings) setQr(result)
      setMessage(successMessage)
      return result
    } catch (requestError) {
      setError(requestError.message)
      return null
    } finally {
      setBusy(false)
    }
  }

  const handleGenerateQr = async () => {
    if (import.meta.env.PROD && window.location.protocol !== 'https:') {
      setError('Personal health QR codes can only be created on a secure HTTPS site.')
      return
    }
    if (qr.status === 'ACTIVE' && !window.confirm('Regenerating will immediately invalidate your existing QR code. Continue?')) return
    const result = await runAction(
      () => generateHealthQr(accessToken),
      'A new QR code is ready. The previous code has been invalidated.',
    )
    if (result?.token) setQrToken(result.token)
  }

  const handleSaveSettings = async () => {
    const result = await runAction(
      () => updateHealthQrSettings(accessToken, settings),
      'Your QR privacy settings have been saved.',
    )
    if (result) setSettings({ ...DEFAULT_SETTINGS, ...result.settings })
  }

  const handleQrEnabled = async (enabled) => {
    const result = await runAction(
      () => updateHealthQrSettings(accessToken, { enabled }),
      enabled ? 'Emergency QR access enabled.' : 'Emergency QR access disabled.',
    )
    if (result) setSettings({ ...DEFAULT_SETTINGS, ...result.settings })
  }

  const handleRevokeQr = async () => {
    if (!window.confirm('Revoke this QR code? It will stop working immediately and must be regenerated to use again.')) return
    const result = await runAction(() => revokeHealthQr(accessToken), 'The QR code has been revoked.')
    if (result) {
      setQrToken('')
      setQrImage('')
    }
  }

  const downloadQr = () => {
    if (!qrImage) return
    const anchor = document.createElement('a')
    anchor.href = qrImage
    anchor.download = 'personal-health-qr.png'
    anchor.click()
  }

  const printQr = () => {
    if (!qrImage) return
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      setError('Allow pop-ups to print your QR code.')
      return
    }
    printWindow.opener = null
    const printableHealthId = /^BDH-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(healthId || '')
      ? healthId
      : 'Unavailable'
    printWindow.document.write(
      `<!doctype html><html><head><meta name="referrer" content="no-referrer"><title>Personal Health QR</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:32px;color:#0f172a}img{width:min(80vw,420px);height:auto}p{font-size:14px}</style></head><body><h1>Personal Health QR</h1><p>Health ID: ${printableHealthId}</p><img alt="Personal health QR code" src="${qrImage}"><script>window.onload=()=>window.print()</script></body></html>`,
    )
    printWindow.document.close()
  }

  const createTemporaryLink = async (event) => {
    event.preventDefault()
    if (import.meta.env.PROD && window.location.protocol !== 'https:') {
      setError('Temporary health links can only be created on a secure HTTPS site.')
      return
    }
    if (!consentConfirmed) {
      setError('Confirm that you understand anyone with this link can see the selected information.')
      return
    }
    const result = await runAction(async () => {
      const share = await createTemporaryHealthShare(accessToken, {
        categories: selectedCategories,
        expiresAt: new Date(Date.now() + EXPIRY_DURATIONS[expiresIn]).toISOString(),
        consentConfirmed: true,
      })
      const url = `${PUBLIC_APP_URL}/health/share/${share.token}`
      setTemporaryLink(url)
      setSelectedCategories([])
      setConsentConfirmed(false)
      setTemporaryShares(await getTemporaryHealthShares(accessToken))
      return { status: 'CREATED' }
    }, 'Temporary link created. Copy it now; the raw link is not saved by the server.')
    return result
  }

  const revokeTemporaryLink = async (shareId) => {
    const result = await runAction(async () => {
      await revokeTemporaryHealthShare(accessToken, shareId)
      setTemporaryShares(await getTemporaryHealthShares(accessToken))
      return { status: 'REVOKED' }
    }, 'Temporary link revoked.')
    return result
  }

  const copyTemporaryLink = async () => {
    try {
      await navigator.clipboard.writeText(temporaryLink)
      setMessage('Temporary link copied.')
      setError('')
    } catch {
      setError('Unable to copy the link. Select and copy it manually.')
    }
  }

  return (
    <GlassCard className="min-w-0 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-100/80">Personal health QR</p>
          <h3 className="mt-2 text-xl font-semibold text-white">Emergency overview access</h3>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Share only the health-profile fields you enable. Medical documents and your full medical timeline are never available from this QR.
          </p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${
          qr.status === 'ACTIVE'
            ? 'border-emerald-300/30 bg-emerald-400/10 text-emerald-100'
            : 'border-white/10 bg-white/5 text-slate-300'
        }`}>
          {loading ? 'Loading…' : qr.status.replace('_', ' ')}
        </span>
      </div>

      {error && <p className="mt-4 rounded-xl border border-red-300/20 bg-red-500/10 p-3 text-sm text-red-100" role="alert">{error}</p>}
      {message && <p className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-500/10 p-3 text-sm text-emerald-100" role="status">{message}</p>}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(220px,0.75fr)_1.25fr]">
        <div className="flex min-h-[250px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-slate-950/30 p-4 text-center">
          {qrImage ? (
            <img className="h-52 w-52 rounded-lg bg-white p-2" src={qrImage} alt="Personal emergency health QR code" />
          ) : (
            <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-dashed border-white/15 text-slate-500">
              <QrCode size={64} aria-hidden="true" />
            </div>
          )}
          <p className="mt-3 text-xs text-slate-400">
            Health ID: <span className="font-mono text-cyan-100">{healthId || 'Unavailable'}</span>
          </p>
          {qr.status === 'ACTIVE' && !qrToken && (
            <p className="mt-2 max-w-xs text-xs text-amber-100/80">
              The secret QR token is not stored in readable form. Regenerate to display or download a new code.
            </p>
          )}
          {qrImage && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" className={buttonClass} onClick={downloadQr}>
                <Download size={14} /> Download PNG
              </button>
              <button type="button" className={buttonClass} onClick={printQr}>
                <Printer size={14} /> Print
              </button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <fieldset disabled={loading || busy || qr.status === 'REVOKED' || qr.status === 'NOT_GENERATED'}>
            <legend className="text-sm font-semibold text-white">Emergency QR privacy settings</legend>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {PRIVACY_OPTIONS.map(([key, label]) => (
                <label key={key} className="flex min-h-11 items-center gap-3 rounded-xl border border-white/10 bg-slate-950/20 px-3 py-2 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={settings[key]}
                    onChange={(event) => setSettings((current) => ({ ...current, [key]: event.target.checked }))}
                    className="h-4 w-4 accent-cyan-400"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={handleSaveSettings} disabled={loading || busy || qr.status === 'REVOKED' || qr.status === 'NOT_GENERATED'}>
              <Check size={14} /> Save privacy settings
            </button>
            {qr.status === 'ACTIVE' ? (
              <button type="button" className={buttonClass} onClick={() => handleQrEnabled(false)} disabled={busy}>
                <ShieldOff size={14} /> Disable QR
              </button>
            ) : qr.status === 'DISABLED' ? (
              <button type="button" className={buttonClass} onClick={() => handleQrEnabled(true)} disabled={busy}>
                <Shield size={14} /> Enable QR
              </button>
            ) : null}
            <button type="button" className={buttonClass} onClick={handleGenerateQr} disabled={loading || busy}>
              <RefreshCw size={14} /> {qr.status === 'NOT_GENERATED' || qr.status === 'REVOKED' ? 'Generate QR' : 'Regenerate QR'}
            </button>
            {qr.status !== 'NOT_GENERATED' && qr.status !== 'REVOKED' && (
              <button type="button" className="inline-flex items-center gap-2 rounded-full border border-red-300/30 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-100 transition hover:bg-red-500/20 disabled:opacity-50" onClick={handleRevokeQr} disabled={busy}>
                <Trash2 size={14} /> Revoke QR
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Sharing is off by default. Revoking or regenerating invalidates the previous QR immediately.
          </p>
        </div>
      </div>

      <div className="mt-7 border-t border-white/10 pt-5">
        <p className="text-sm font-semibold text-white">Temporary health information link</p>
        <p className="mt-1 text-sm text-slate-400">
          Select profile fields for a separate, time-limited link. This does not change your emergency QR permissions.
        </p>
        <form className="mt-4 space-y-4" onSubmit={createTemporaryLink}>
          <div className="grid gap-2 sm:grid-cols-2">
            {TEMPORARY_OPTIONS.map(([category, label]) => (
              <label key={category} className="flex min-h-11 items-center gap-3 rounded-xl border border-white/10 bg-slate-950/20 px-3 py-2 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(category)}
                  onChange={(event) => setSelectedCategories((current) => (
                    event.target.checked
                      ? [...current, category]
                      : current.filter((value) => value !== category)
                  ))}
                  className="h-4 w-4 accent-cyan-400"
                />
                {label}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Expires after
              <select className={fieldClass} value={expiresIn} onChange={(event) => setExpiresIn(event.target.value)}>
                <option value="1h">1 hour</option>
                <option value="6h">6 hours</option>
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
              </select>
            </label>
            <label className="flex items-start gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(event) => setConsentConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-cyan-400"
              />
              I understand anyone with this link can view the selected fields until expiry or revocation.
            </label>
            <button type="submit" className={buttonClass} disabled={busy || selectedCategories.length === 0 || !consentConfirmed}>
              Create temporary link
            </button>
          </div>
        </form>

        {temporaryLink && (
          <div className="mt-4 rounded-xl border border-cyan-300/20 bg-cyan-400/5 p-3">
            <label className="text-xs text-slate-400" htmlFor="temporary-health-link">Temporary link (shown only once)</label>
            <div className="mt-2 flex flex-wrap gap-2">
              <input id="temporary-health-link" className={`${fieldClass} min-w-0 flex-1`} readOnly value={temporaryLink} />
              <button type="button" className={buttonClass} onClick={copyTemporaryLink}><Check size={14} /> Copy link</button>
            </div>
          </div>
        )}

        {temporaryShares.length > 0 && (
          <ul className="mt-4 space-y-2">
            {temporaryShares.map((share) => (
              <li key={share.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/20 p-3">
                <div>
                  <p className="text-sm text-white">{share.categories.join(', ').replace(/_/g, ' ')}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {share.status} · expires {new Date(share.expiresAt).toLocaleString()}
                  </p>
                </div>
                {share.status === 'ACTIVE' && (
                  <button type="button" className="rounded-full border border-red-300/25 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-100" onClick={() => revokeTemporaryLink(share.id)} disabled={busy}>
                    Revoke link
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </GlassCard>
  )
}

export default QRHealthProfile
