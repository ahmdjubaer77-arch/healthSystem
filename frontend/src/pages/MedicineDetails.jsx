import { useEffect, useState } from 'react'
import { ArrowLeft, BadgeCheck, Building2, CalendarCheck, FlaskConical, PackageCheck, Pill, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import GlassCard from '../components/common/GlassCard'
import LoadingState from '../components/common/LoadingState'
import ErrorState from '../components/common/ErrorState'
import AroggaOrderButton from '../components/medicines/AroggaOrderButton'
import { getMedicineCatalogueById } from '../services/api'
import { getSafeAroggaProductUrl } from '../utils/arogga-url'

function formatDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(date)
}

function formatPrice(value) {
  if (value === null || value === undefined) return ''
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency: 'BDT',
    maximumFractionDigits: 2,
  }).format(value)
}

function MedicineDetails() {
  const { id } = useParams()
  const [medicine, setMedicine] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getMedicineCatalogueById(id)
      .then((result) => { if (active) setMedicine(result) })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, reloadKey])

  if (loading) return <LoadingState label="Loading medicine details" />
  if (error) return <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} />
  if (!medicine) return <ErrorState message="Medicine not found." />

  const price = medicine.displayedPrice !== null && medicine.displayedPrice !== undefined
    ? formatPrice(medicine.displayedPrice)
    : ''
  const availability = medicine.availabilityStatus === 'UNKNOWN' ? '' : medicine.availabilityStatus
  const hasSafeAroggaUrl = Boolean(getSafeAroggaProductUrl(medicine.aroggaProductUrl))
  const imageStyle = {
    transform: `translate(${medicine.imagePositionX || 0}%, ${medicine.imagePositionY || 0}%) scale(${medicine.imageZoom || 1})`,
  }

  return (
    <div className="medicine-details-page">
      <Link to="/medicines" className="medicine-details-back"><ArrowLeft size={15} /> Back to catalogue</Link>

      <GlassCard className="medicine-details-card">
        <div className="medicine-details-media">
          {medicine.imageUrl
            ? <img src={medicine.imageUrl} alt={medicine.name} style={imageStyle} />
            : <Pill size={54} aria-hidden="true" />}
        </div>

        <div className="medicine-details-content">
          <p className="medicine-details-category">{medicine.category}</p>
          <h1>{medicine.name}</h1>
          {medicine.genericName && <p className="medicine-details-generic">{medicine.genericName}</p>}

          <div className="medicine-details-facts">
            {medicine.brand && <span><BadgeCheck size={16} /><small>Brand</small><strong>{medicine.brand}</strong></span>}
            {medicine.manufacturer && <span><Building2 size={16} /><small>Manufacturer</small><strong>{medicine.manufacturer}</strong></span>}
            {(medicine.strength || medicine.dosageForm) && (
              <span><FlaskConical size={16} /><small>Strength / form</small><strong>{[medicine.strength, medicine.dosageForm].filter(Boolean).join(' · ')}</strong></span>
            )}
            <span><ShieldCheck size={16} /><small>Prescription</small><strong>{medicine.prescriptionRequired ? 'Required' : 'Not required'}</strong></span>
            {availability && (
              <span><PackageCheck size={16} /><small>Availability</small><strong>{availability === 'AVAILABLE' ? 'Available' : 'Unavailable'}</strong></span>
            )}
          </div>

          {medicine.description && <p className="medicine-details-description">{medicine.description}</p>}

          <div className="medicine-details-price">
            {price ? <strong>{price}</strong> : <span>Price not verified</span>}
            {medicine.originalPrice !== null && medicine.originalPrice !== undefined && (
              <small>Original: {formatPrice(medicine.originalPrice)}</small>
            )}
          </div>

          <div className="medicine-details-source">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              <small>Catalogue source</small>
              <strong>{medicine.dataSource === 'AROGGA_FEED' ? 'Authorized Arogga feed' : 'Admin-managed verified catalogue'}</strong>
            </span>
            <span>
              <CalendarCheck size={15} aria-hidden="true" />
              <small>Last verified</small>
              <strong>{formatDate(medicine.dataVerifiedAt)}</strong>
            </span>
          </div>

          <div className="medicine-details-order">
            <AroggaOrderButton productUrl={medicine.aroggaProductUrl} />
            <p>You will leave this website and continue on Arogga. Arogga handles checkout, payment and delivery.</p>
            {!hasSafeAroggaUrl && <small>A valid Arogga product URL is not available for this medicine.</small>}
          </div>
        </div>
      </GlassCard>
    </div>
  )
}

export default MedicineDetails
