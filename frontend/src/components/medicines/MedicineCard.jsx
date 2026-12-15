import { BadgeCheck, Building2, FlaskConical, PackageCheck, Pill } from 'lucide-react'
import { Link } from 'react-router-dom'
import GlassCard from '../common/GlassCard'
import AroggaOrderButton from './AroggaOrderButton'
import { getMedicineImageStyle } from '../../utils/medicine-image'

function formatPrice(value) {
  if (value === null || value === undefined) return ''
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency: 'BDT',
    maximumFractionDigits: 2,
  }).format(value)
}

function MedicineCard({ medicine }) {
  const price = medicine.displayedPrice !== null && medicine.displayedPrice !== undefined
    ? formatPrice(medicine.displayedPrice)
    : ''
  const availability = medicine.availabilityStatus === 'UNKNOWN' ? '' : medicine.availabilityStatus
  const imageStyle = getMedicineImageStyle(medicine)

  return (
    <GlassCard className="medicine-catalogue-card">
      <Link to={`/medicines/${medicine.id}`} className="medicine-catalogue-image medicine-cover-viewport" aria-label={`View ${medicine.name}`}>
        {medicine.imageUrl
          ? <img src={medicine.imageUrl} alt={medicine.name} loading="lazy" style={imageStyle} />
          : <Pill size={30} aria-hidden="true" />}
      </Link>

      <div className="medicine-catalogue-card-body">
        <div>
          <p className="medicine-catalogue-category">{medicine.category}</p>
          <Link to={`/medicines/${medicine.id}`} className="medicine-catalogue-name">{medicine.name}</Link>
          {medicine.genericName && <p className="medicine-catalogue-generic">{medicine.genericName}</p>}
        </div>

        <div className="medicine-catalogue-facts">
          {medicine.brand && <span><BadgeCheck size={14} />{medicine.brand}</span>}
          {medicine.manufacturer && <span><Building2 size={14} />{medicine.manufacturer}</span>}
          {(medicine.strength || medicine.dosageForm) && (
            <span><FlaskConical size={14} />{[medicine.strength, medicine.dosageForm].filter(Boolean).join(' · ')}</span>
          )}
          {availability && (
            <span className={availability === 'AVAILABLE' ? 'is-available' : 'is-unavailable'}>
              <PackageCheck size={14} />{availability === 'AVAILABLE' ? 'Available' : 'Unavailable'}
            </span>
          )}
        </div>

        <div className="medicine-catalogue-card-footer">
          <div>
            {price ? <strong>{price}</strong> : <span>Price not verified</span>}
            {medicine.prescriptionRequired && <small>Prescription required</small>}
          </div>
          <div className="medicine-catalogue-actions">
            <Link to={`/medicines/${medicine.id}`} className="medicine-catalogue-details-link">View details</Link>
            <AroggaOrderButton productUrl={medicine.aroggaProductUrl} />
          </div>
        </div>
      </div>
    </GlassCard>
  )
}

export default MedicineCard
