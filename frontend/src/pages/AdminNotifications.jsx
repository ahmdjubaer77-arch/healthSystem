import { useState } from 'react'
import { BellRing, Send } from 'lucide-react'
import AdminBreadcrumb from '../components/admin/AdminBreadcrumb'
import AdminPageContainer from '../components/admin/AdminPageContainer'
import AdminPageHeader from '../components/admin/AdminPageHeader'
import GlassCard from '../components/common/GlassCard'
import { useAuth } from '../context/AuthContext'
import { createAdminAnnouncement } from '../services/api'

const EMPTY_ANNOUNCEMENT = { title: '', message: '', link: '' }

function AdminNotifications() {
  const { accessToken } = useAuth()
  const [announcement, setAnnouncement] = useState(EMPTY_ANNOUNCEMENT)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const updateField = (event) => {
    const { name, value } = event.target
    setAnnouncement((current) => ({ ...current, [name]: value }))
  }

  const sendAnnouncement = async (event) => {
    event.preventDefault()
    setSending(true)
    setError('')
    setSuccess('')
    try {
      const result = await createAdminAnnouncement(accessToken, announcement)
      setSuccess(`Announcement delivered to ${result.sentCount} user${result.sentCount === 1 ? '' : 's'} with announcements enabled.`)
      setAnnouncement(EMPTY_ANNOUNCEMENT)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <AdminPageContainer>
      <AdminBreadcrumb items={[]} />
      <AdminPageHeader
        eyebrow="Communication"
        title="Notifications"
        description="Send an in-app announcement to active users who have announcements enabled."
      />

      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
        <GlassCard className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="rounded-2xl border border-cyan-300/20 bg-cyan-400/10 p-2 text-cyan-100"><BellRing size={18} /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-100/70">In-app delivery</p>
              <h2 className="mt-1 text-lg font-semibold text-white">New announcement</h2>
            </div>
          </div>

          <form onSubmit={sendAnnouncement} className="mt-5 grid gap-4">
            <label className="grid gap-1.5 text-sm text-slate-300">
              Title
              <input required maxLength={120} name="title" value={announcement.title} onChange={updateField} className="h-11 rounded-xl border border-white/10 bg-slate-950/30 px-3 text-white outline-none focus:border-cyan-300/40" />
            </label>
            <label className="grid gap-1.5 text-sm text-slate-300">
              Message
              <textarea required maxLength={500} rows={5} name="message" value={announcement.message} onChange={updateField} className="resize-y rounded-xl border border-white/10 bg-slate-950/30 p-3 text-white outline-none focus:border-cyan-300/40" />
            </label>
            <label className="grid gap-1.5 text-sm text-slate-300">
              In-app link (optional)
              <input maxLength={200} name="link" value={announcement.link} onChange={updateField} placeholder="/blood" className="h-11 rounded-xl border border-white/10 bg-slate-950/30 px-3 text-white outline-none focus:border-cyan-300/40" />
              <small className="text-xs text-slate-500">Use an internal path only, such as /health or /blood.</small>
            </label>

            {error && <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-400/10 px-3 py-2 text-sm text-rose-100">{error}</p>}
            {success && <p role="status" className="rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-100">{success}</p>}

            <button type="submit" disabled={sending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-wait disabled:opacity-60">
              <Send size={15} />{sending ? 'Sending…' : 'Send announcement'}
            </button>
          </form>
        </GlassCard>

        <GlassCard className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Delivery notes</h2>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
            <li>Announcements are stored in each recipient’s in-app notification inbox.</li>
            <li>Only active accounts with announcements enabled receive the announcement.</li>
            <li>This does not send SMS, email, or browser push notifications.</li>
            <li>Use concise, verified information and link only to an internal app page.</li>
          </ul>
        </GlassCard>
      </div>
    </AdminPageContainer>
  )
}

export default AdminNotifications
