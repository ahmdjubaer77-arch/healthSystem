import { useCallback, useEffect, useState } from 'react'
import { Bell, BellOff, BellRing, CalendarClock, Check, CheckCheck, Clock3, HeartPulse, ShieldCheck, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import GlassCard from '../components/common/GlassCard'
import SectionHeader from '../components/common/SectionHeader'
import EmptyState from '../components/common/EmptyState'
import ErrorState from '../components/common/ErrorState'
import LoadingState from '../components/common/LoadingState'
import { useAuth } from '../context/AuthContext'
import {
  clearNotificationInbox,
  createHealthReminder,
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '../services/api'

const PAGE_SIZE = 20
const PREFERENCE_ITEMS = [
  { key: 'bloodEmergency', label: 'Blood & emergency updates', description: 'Updates when your request is received or its status changes.', icon: HeartPulse },
  { key: 'healthReminders', label: 'Health reminders', description: 'Reminders you schedule in this app.', icon: CalendarClock },
  { key: 'accountSecurity', label: 'Account security', description: 'Sign-in, password, and email changes.', icon: ShieldCheck },
  { key: 'announcements', label: 'Announcements', description: 'Important platform updates from administrators.', icon: BellRing },
]

const CATEGORY_LABELS = {
  bloodEmergency: 'Blood & emergency',
  healthReminders: 'Health reminder',
  accountSecurity: 'Account security',
  announcements: 'Announcement',
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function getDefaultReminderTime() {
  const date = new Date(Date.now() + 60 * 60 * 1000)
  date.setMinutes(0, 0, 0)
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}

function notifyNavbar() {
  window.dispatchEvent(new Event('notification-inbox-updated'))
}

function PreferenceToggle({ item, enabled, disabled, onToggle }) {
  const Icon = enabled ? BellRing : BellOff
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/20 p-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="rounded-full bg-white/5 p-2 text-slate-200"><Icon size={15} /></span>
        <span className="min-w-0">
          <strong className="block text-sm font-medium text-slate-100">{item.label}</strong>
          <small className="mt-1 block text-xs leading-5 text-slate-400">{item.description}</small>
        </span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={item.label}
        disabled={disabled}
        onClick={onToggle}
        className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition disabled:cursor-wait disabled:opacity-60 ${
          enabled ? 'border-cyan-300/35 bg-cyan-400/20' : 'border-white/10 bg-slate-900/40'
        }`}
      >
        <span className={`h-5 w-5 rounded-full bg-white transition ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  )
}

function Notifications() {
  const { accessToken } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [upcomingReminders, setUpcomingReminders] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, pages: 0 })
  const [preferences, setPreferences] = useState({})
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [savingPreference, setSavingPreference] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const [savingReminder, setSavingReminder] = useState(false)
  const [reminderError, setReminderError] = useState('')
  const [reminderForm, setReminderForm] = useState({
    title: '',
    message: '',
    scheduledFor: getDefaultReminderTime(),
  })

  const loadNotifications = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) {
      setLoading(true)
      setError('')
    }
    try {
      const [inbox, savedPreferences] = await Promise.all([
        getNotifications(accessToken, {
          page,
          limit: PAGE_SIZE,
          ...(unreadOnly ? { unread: true } : {}),
        }),
        getNotificationPreferences(accessToken),
      ])
      setNotifications(inbox.notifications)
      setUpcomingReminders(inbox.upcomingReminders)
      setUnreadCount(inbox.unreadCount)
      setPagination(inbox.pagination)
      setPreferences(savedPreferences)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [accessToken, page, unreadOnly])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      loadNotifications({ quiet: true })
    }, 60_000)
    return () => window.clearInterval(intervalId)
  }, [loadNotifications])

  const updatePreference = async (key) => {
    const nextValue = !preferences[key]
    setSavingPreference(key)
    setError('')
    setNotice('')
    try {
      const saved = await updateNotificationPreferences(accessToken, { [key]: nextValue })
      setPreferences(saved)
      setNotice('Notification preference saved.')
      notifyNavbar()
      await loadNotifications()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingPreference('')
    }
  }

  const markRead = async (id) => {
    setUpdatingId(id)
    setError('')
    try {
      await markNotificationRead(accessToken, id)
      notifyNavbar()
      await loadNotifications()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUpdatingId('')
    }
  }

  const removeNotification = async (id) => {
    setUpdatingId(id)
    setError('')
    try {
      await deleteNotification(accessToken, id)
      notifyNavbar()
      await loadNotifications()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUpdatingId('')
    }
  }

  const markAllRead = async () => {
    setError('')
    setNotice('')
    try {
      await markAllNotificationsRead(accessToken)
      notifyNavbar()
      await loadNotifications()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const clearInbox = async () => {
    setError('')
    setNotice('')
    try {
      await clearNotificationInbox(accessToken)
      notifyNavbar()
      setNotice('Inbox cleared. Scheduled reminders are unchanged.')
      setPage(1)
      await loadNotifications()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const submitReminder = async (event) => {
    event.preventDefault()
    setReminderError('')
    setNotice('')
    setSavingReminder(true)
    try {
      await createHealthReminder(accessToken, {
        ...reminderForm,
        scheduledFor: new Date(reminderForm.scheduledFor).toISOString(),
      })
      setReminderForm({ title: '', message: '', scheduledFor: getDefaultReminderTime() })
      setNotice('Health reminder scheduled.')
      await loadNotifications()
    } catch (requestError) {
      setReminderError(requestError.message)
    } finally {
      setSavingReminder(false)
    }
  }

  return (
    <div className="space-y-6 py-4">
      <SectionHeader
        kicker="Your account"
        title="Notifications"
        subtitle="Manage your in-app alerts, saved preferences, and scheduled health reminders."
      />

      {error && <ErrorState title="Notification update failed" description={error} onRetry={loadNotifications} />}
      {notice && <p role="status" className="rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">{notice}</p>}

      <div className="grid items-start gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <GlassCard className="min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-100/70">Your inbox</p>
              <h2 className="mt-1 text-xl font-semibold text-white">Recent alerts <span className="text-sm font-normal text-slate-400">({unreadCount} unread)</span></h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!unreadCount || loading} onClick={markAllRead} className="rounded-full border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/5 disabled:opacity-50">
                <CheckCheck size={14} className="mr-1 inline" />Mark all read
              </button>
              <button type="button" disabled={!pagination.total || loading} onClick={clearInbox} className="rounded-full border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/5 disabled:opacity-50">
                <Trash2 size={14} className="mr-1 inline" />Clear inbox
              </button>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => { setUnreadOnly(false); setPage(1) }} aria-pressed={!unreadOnly} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!unreadOnly ? 'bg-cyan-300 text-slate-950' : 'border border-white/10 text-slate-300'}`}>All</button>
            <button type="button" onClick={() => { setUnreadOnly(true); setPage(1) }} aria-pressed={unreadOnly} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${unreadOnly ? 'bg-cyan-300 text-slate-950' : 'border border-white/10 text-slate-300'}`}>Unread</button>
          </div>

          {loading && <LoadingState label="Loading your notifications" className="mt-5" />}
          {!loading && !error && notifications.length === 0 && (
            <div className="mt-5"><EmptyState icon={Bell} title={unreadOnly ? 'No unread notifications' : 'Your inbox is clear'} message={unreadOnly ? 'New unread alerts will appear here.' : 'Updates about your requests and account will appear here.'} /></div>
          )}
          {!loading && notifications.length > 0 && (
            <div className="mt-5 space-y-3">
              {notifications.map((item) => (
                <article key={item.id} className={`rounded-2xl border p-4 transition ${item.readAt ? 'border-white/10 bg-slate-950/15' : 'border-cyan-300/20 bg-cyan-400/[0.06]'}`}>
                  <div className="flex items-start gap-3">
                    <span className={`mt-0.5 rounded-xl p-2 ${item.readAt ? 'bg-white/5 text-slate-400' : 'bg-cyan-300/10 text-cyan-100'}`}><BellRing size={16} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                        {!item.readAt && <span className="rounded-full bg-cyan-300/10 px-2 py-0.5 text-[0.65rem] font-semibold text-cyan-100">New</span>}
                      </div>
                      <p className="mt-1 text-xs font-medium text-cyan-100/70">{CATEGORY_LABELS[item.category] || item.category}</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{item.message}</p>
                      <p className="mt-2 flex items-center gap-1 text-xs text-slate-500"><Clock3 size={12} />{formatDate(item.createdAt)}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {item.link && <Link to={item.link} onClick={() => { if (!item.readAt) void markRead(item.id) }} className="rounded-full bg-cyan-300 px-3 py-1.5 text-xs font-semibold text-slate-950">Open</Link>}
                        {!item.readAt && <button type="button" disabled={updatingId === item.id} onClick={() => markRead(item.id)} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-50"><Check size={13} className="mr-1 inline" />Mark read</button>}
                        <button type="button" disabled={updatingId === item.id} onClick={() => removeNotification(item.id)} aria-label={`Delete ${item.title}`} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-300 disabled:opacity-50"><Trash2 size={13} className="mr-1 inline" />Delete</button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && pagination.pages > 1 && (
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-slate-400">
              <span>Page {pagination.page} of {pagination.pages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-full border border-white/10 px-3 py-2 text-slate-200 disabled:opacity-40">Previous</button>
                <button type="button" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-white/10 px-3 py-2 text-slate-200 disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </GlassCard>

        <div className="grid min-w-0 gap-5">
          <GlassCard className="p-4 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="rounded-2xl border border-cyan-300/20 bg-cyan-400/10 p-2 text-cyan-100"><Bell size={18} /></span>
              <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-100/70">Preferences</p><h2 className="mt-1 text-lg font-semibold text-white">Choose your alerts</h2></div>
            </div>
            <div className="mt-4 space-y-3">
              {PREFERENCE_ITEMS.map((item) => (
                <PreferenceToggle
                  key={item.key}
                  item={item}
                  enabled={Boolean(preferences[item.key])}
                  disabled={Boolean(savingPreference)}
                  onToggle={() => updatePreference(item.key)}
                />
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-400">These are in-app notifications only. No SMS, email, or push message is sent.</p>
            {savingPreference && <p role="status" className="mt-2 text-xs text-cyan-100">Saving preference…</p>}
          </GlassCard>

          <GlassCard className="p-4 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-2 text-emerald-100"><CalendarClock size={18} /></span>
              <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-100/70">Health</p><h2 className="mt-1 text-lg font-semibold text-white">Schedule a reminder</h2></div>
            </div>
            <form onSubmit={submitReminder} className="mt-4 grid gap-3">
              <label className="grid gap-1.5 text-xs text-slate-300">
                Reminder title
                <input required maxLength={120} value={reminderForm.title} onChange={(event) => setReminderForm((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Take evening medicine" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none focus:border-cyan-300/40" />
              </label>
              <label className="grid gap-1.5 text-xs text-slate-300">
                Note (optional)
                <textarea maxLength={500} rows={2} value={reminderForm.message} onChange={(event) => setReminderForm((current) => ({ ...current, message: event.target.value }))} placeholder="Add a note for yourself" className="w-full resize-y rounded-xl border border-white/10 bg-slate-950/30 p-3 text-sm text-white outline-none focus:border-cyan-300/40" />
              </label>
              <label className="grid gap-1.5 text-xs text-slate-300">
                Date and time
                <input required type="datetime-local" min={getDefaultReminderTime()} value={reminderForm.scheduledFor} onChange={(event) => setReminderForm((current) => ({ ...current, scheduledFor: event.target.value }))} className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none focus:border-cyan-300/40" />
              </label>
              {reminderError && <p role="alert" className="text-xs text-rose-200">{reminderError}</p>}
              <button type="submit" disabled={savingReminder || !preferences.healthReminders} className="min-h-11 rounded-xl bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50">
                {savingReminder ? 'Scheduling…' : 'Schedule reminder'}
              </button>
              {!preferences.healthReminders && <p className="text-xs text-amber-100">Turn on health reminders above to schedule reminders.</p>}
            </form>

            {upcomingReminders.length > 0 && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <h3 className="text-sm font-semibold text-white">Upcoming reminders</h3>
                <div className="mt-3 space-y-2">
                  {upcomingReminders.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/20 p-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">{item.title}</p>
                        <p className="mt-1 text-xs text-slate-400">{formatDate(item.scheduledFor)}</p>
                      </div>
                      <button type="button" disabled={updatingId === item.id} onClick={() => removeNotification(item.id)} aria-label={`Cancel ${item.title}`} className="shrink-0 rounded-full p-2 text-slate-400 hover:bg-white/5 hover:text-rose-200 disabled:opacity-50"><Trash2 size={15} /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  )
}

export default Notifications
