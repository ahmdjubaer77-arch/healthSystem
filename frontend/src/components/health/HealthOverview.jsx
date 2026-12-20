import { CalendarDays, Droplet, Edit3, MapPin, Phone, ShieldCheck, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import GlassCard from '../common/GlassCard'
import ProfileAvatar from '../common/ProfileAvatar'

function HealthOverview({ profile, user }) {
  const navigate = useNavigate()
  const [contactName, contactRelationship, contactPhone] = profile.emergencyContact.split(' — ')
  const profileDetails = [
    { label: 'Date of birth', value: profile.dateOfBirth, icon: CalendarDays },
    { label: 'Blood group', value: profile.bloodGroup, icon: Droplet },
    { label: 'District', value: profile.district, icon: MapPin },
    { label: 'Area', value: profile.area, icon: MapPin },
    { label: 'Mobile number', value: profile.mobileNumber, icon: Phone },
  ]

  return (
    <section id="overview" className="health-overview-layout scroll-mt-24 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(17rem,1fr)]">
      <GlassCard className="health-profile-summary min-w-0 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-400/10 text-cyan-100">
              <UserRound size={17} aria-hidden="true" />
            </span>
            <h2 className="truncate text-lg font-semibold text-white">Profile summary</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/profile?editProfile=1')}
            className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-400/5 px-3 py-1.5 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
          >
            <Edit3 size={14} aria-hidden="true" />
            Edit
          </button>
        </div>

        <div className="mt-4 flex min-w-0 items-center gap-4 border-b border-white/10 px-2 pb-4">
          <ProfileAvatar user={user} size="lg" className="health-profile-avatar" />
          <div className="min-w-0">
            <h3 className="truncate text-xl font-bold text-white">{profile.fullName}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-300">
              <span>{profile.gender}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.age}</span>
            </div>
          </div>
        </div>

        <dl className="mt-4 grid min-w-0 grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-5">
          {profileDetails.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex min-w-0 items-start gap-2.5">
              <Icon size={17} className="mt-0.5 shrink-0 text-cyan-200" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs text-slate-400">{label}</dt>
                <dd className="mt-0.5 break-words text-sm font-semibold text-white">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </GlassCard>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-1">
        <GlassCard className="health-emergency-contact min-w-0 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-300/20 bg-rose-400/10 text-rose-200">
              <Phone size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white">Emergency contact</h2>
              <p className="mt-2 break-words text-sm font-semibold text-white">
                {contactName === 'Not provided' ? contactName : contactName || profile.emergencyContact}
              </p>
              {contactName !== 'Not provided' && contactRelationship && (
                <p className="mt-0.5 text-xs text-slate-300">{contactRelationship}</p>
              )}
              {contactPhone && contactPhone !== 'No phone' && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-300">
                  <Phone size={13} aria-hidden="true" />
                  {contactPhone}
                </p>
              )}
            </div>
          </div>
        </GlassCard>

        <GlassCard className="health-private-note min-w-0 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-300/20 bg-emerald-400/10 text-emerald-200">
              <ShieldCheck size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white">Private note</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{profile.privacyNote}</p>
            </div>
          </div>
        </GlassCard>
      </div>
    </section>
  )
}

export default HealthOverview
