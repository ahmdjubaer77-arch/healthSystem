import { MapPin, ShieldCheck } from 'lucide-react'
import GlassCard from '../common/GlassCard'
import StatusBadge from '../common/StatusBadge'
import { useLanguage } from '../../context/LanguageContext'

function BloodDonorCard({ donor }) {
  const { t } = useLanguage()
  const badgeVariant = donor.availability === 'AVAILABLE' ? 'success' : 'warning'
  const location = [donor.location?.upazila, donor.location?.district].filter(Boolean).join(', ')

  return (
    <GlassCard className="home-blood-card">
      <div className="home-blood-card-top">
        <h3 className="home-blood-card-title">{t('homeDonorVerified', 'Verified donor')}</h3>
        <StatusBadge label={t('available', 'Available')} variant={badgeVariant} />
      </div>

      <div className="home-blood-group">
        <span>{t('homeBloodGroup', 'Blood Group')}</span>
        <strong>{donor.bloodGroup}</strong>
      </div>

      <div className="home-blood-location">
        <span className="home-blood-location-icon" aria-hidden="true">
          <MapPin size={16} />
        </span>
        <div>
          <span className="home-blood-location-label">{t('homeApproximate', 'Approx.')}</span>
          <p>{location || t('homeLocationNotListed', 'Location not listed')}</p>
        </div>
      </div>

      <div className="home-blood-card-footer">
        <span>
          <ShieldCheck size={14} aria-hidden="true" />
          {t('homeVerifiedListing', 'Verified listing')}
        </span>
      </div>
    </GlassCard>
  )
}

export default BloodDonorCard
