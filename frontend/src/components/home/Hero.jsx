import { useState } from 'react'
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Check,
  HeartPulse,
  Plus,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'

const trustItems = [
  { icon: ShieldCheck, titleKey: 'homeTrustSecure', title: 'Secure', detailKey: 'homeTrustSecureDetail', detail: 'Private health records' },
  { icon: HeartPulse, titleKey: 'homeTrustConnected', title: 'Connected', detailKey: 'homeTrustConnectedDetail', detail: 'Care in one place' },
  { icon: BadgeCheck, titleKey: 'homeTrustVerified', title: 'Verified', detailKey: 'homeTrustVerifiedDetail', detail: 'Provider listings' },
  { icon: PhoneCall, titleKey: 'homeTrustEmergency', title: 'Emergency', detailKey: 'homeTrustEmergencyDetail', detail: 'Official contact links' },
]

const careFeatures = [
  ['homeHeroChecklistServices', 'Explore local services'],
  ['homeHeroChecklistRecords', 'Manage your health records'],
  ['homeHeroChecklistEmergency', 'Get timely emergency support'],
]

function Hero() {
  const { language, t } = useLanguage()
  const { user } = useAuth()
  const [failedProfilePictureUrl, setFailedProfilePictureUrl] = useState('')
  const profilePictureUrl = user?.profilePicture?.url
  const hasProfilePhoto = Boolean(profilePictureUrl && profilePictureUrl !== failedProfilePictureUrl)
  const heroImage = hasProfilePhoto ? profilePictureUrl : '/nirogix-doctor-hero.svg'

  return (
    <section className={`home-hero ${language === 'bn' ? 'is-bangla' : ''}`} aria-labelledby="home-hero-title">
      <div className="home-hero-copy">
        <p className="home-hero-kicker">
          <span className="home-hero-kicker-mark" aria-hidden="true"><HeartPulse size={14} /></span>
          {t('homeHeroKicker', 'Healthcare, All in One Place')}
        </p>
        <h1 id="home-hero-title">
          {language === 'en' ? (
            <>
              <span>Healthcare,</span>
              <span className="home-hero-title-accent">Made Simple.</span>
            </>
          ) : t('homeHeroTitle', 'স্বাস্থ্যসেবা, এখন আরও সহজ')}
        </h1>
        <p className="home-hero-description">
          {t('homeHeroDescription', 'Find hospitals, doctors, medicines, and blood support. Keep your personal health information organized and secure in one place.')}
        </p>
        <div className="home-hero-actions">
          <a className="home-primary-action" href="#quick-access">
            {t('homeHeroFindService', 'Explore Services')} <ArrowDown size={16} aria-hidden="true" />
          </a>
          <Link className="home-secondary-action" to="/health">
            {t('myHealth', 'My Health')} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <ul className="home-hero-trust-list" aria-label={t('homeHeroTrustLabel', 'Platform highlights')}>
          {trustItems.map(({ icon: Icon, titleKey, title, detailKey, detail }) => (
            <li key={titleKey} className="home-hero-trust-item">
              <Icon size={20} aria-hidden="true" />
              <span>
                <strong>{t(titleKey, title)}</strong>
                <small>{t(detailKey, detail)}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <aside
        className={`home-hero-visual${hasProfilePhoto ? ' has-profile-photo' : ''}`}
        aria-label={t('homeHeroFeatures', 'Healthcare features')}
      >
        <div className="home-hero-visual-glow" aria-hidden="true" />
        <img
          className={`home-hero-doctor${hasProfilePhoto ? ' is-profile-photo' : ''}`}
          src={heroImage}
          alt={hasProfilePhoto ? `${user?.name || 'Your'} profile photo` : ''}
          onError={hasProfilePhoto ? () => setFailedProfilePictureUrl(profilePictureUrl) : undefined}
        />
        <span className="home-hero-health-badge" aria-hidden="true"><Plus size={27} strokeWidth={3} /></span>
        <Activity className="home-hero-heartbeat" size={74} strokeWidth={1.5} aria-hidden="true" />
        <div className="home-hero-feature-card">
          <span className="home-hero-feature-mark" aria-hidden="true"><HeartPulse size={19} /></span>
          <div className="home-hero-feature-copy">
            <p className="home-hero-feature-title">{t('homeHeroFeatureTitle', 'Care that keeps you in control')}</p>
            <ul>
              {careFeatures.map(([key, fallback]) => (
                <li key={key}>
                  <Check size={14} aria-hidden="true" />
                  <span>{t(key, fallback)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </section>
  )
}

export default Hero
