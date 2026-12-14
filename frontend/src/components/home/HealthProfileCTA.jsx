import { ArrowRight, Droplets, MapPin, ShieldCheck, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import GlassCard from '../common/GlassCard'
import { useLanguage } from '../../context/LanguageContext'
import { useAuth } from '../../context/AuthContext'

function HealthProfileCTA() {
  const { t } = useLanguage()
  const { user } = useAuth()
  const location = [user?.location?.area, user?.location?.district]
    .filter(Boolean)
    .join(', ')
  const profileItems = [
    {
      key: 'name',
      label: t('profileName', 'Name'),
      value: user?.name,
      icon: UserRound,
    },
    {
      key: 'bloodGroup',
      label: t('bloodGroup', 'Blood group'),
      value: user?.bloodGroup,
      icon: Droplets,
    },
    {
      key: 'location',
      label: t('location', 'Location'),
      value: location,
      icon: MapPin,
    },
  ].filter((item) => item.value)

  return (
    <section className="home-health-promo">
      <GlassCard className="home-health-cta overflow-hidden p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="home-health-kicker">{t('homeHealthKicker', 'Personal health')}</p>
            <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">{t('homeHealthTitle', 'Keep your health information organized')}</h2>
            <p className="home-health-description">
              {t('homeHealthDescription', 'Keep your medical history, prescriptions, reports, doctor visits, and emergency contacts together.')}
            </p>
            {profileItems.length > 0 && (
              <div className="home-health-user-summary" aria-label={t('profileSummary', 'Available profile information')}>
                {profileItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.key} className="home-health-user-item">
                      <Icon size={15} aria-hidden="true" />
                      <span>
                        <small>{item.label}</small>
                        <strong>{item.value}</strong>
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col items-start gap-4">
            <Link
              to="/health"
              className="home-health-link"
            >
              {t('myHealth', 'Open My Health')}
              <ArrowRight size={16} />
            </Link>
            <div className="home-health-private">
              <ShieldCheck size={16} className="text-emerald-300" />
              {t('homePrivateInfo', 'Designed to help keep your health information private and secure.')}
            </div>
          </div>
        </div>
      </GlassCard>
    </section>
  )
}

export default HealthProfileCTA
