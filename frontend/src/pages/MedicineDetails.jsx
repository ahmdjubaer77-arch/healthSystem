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

function getMedicineDetailsImageStyle(medicine) {
  const rawZoom = Number(medicine.imageZoom)
  const zoom = Math.max(1, Math.min(3, Number.isFinite(rawZoom) ? rawZoom : 1))
  const maxOffset = ((zoom - 1) / 2) * 100
  const clampOffset = (value) => Math.max(-maxOffset, Math.min(maxOffset, Number(value) || 0))

  return {
    transform: `translate(${clampOffset(medicine.imagePositionX)}%, ${clampOffset(medicine.imagePositionY)}%) scale(${zoom})`,
    objectPosition: 'center',
  }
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
  const imageStyle = getMedicineDetailsImageStyle(medicine)

  return (
    <div className="medicine-details-page">
      <Link to="/medicines" className="medicine-details-back"><ArrowLeft size={15} /> Back to catalogue</Link>

      <header className="medicine-details-heading">
        <div className="medicine-details-heading-meta">
          <span className="medicine-details-category">{medicine.category || 'Medicine'}</span>
          <span className="medicine-details-verified"><ShieldCheck size={14} /> Medicine catalogue</span>
        </div>
        <h1>{medicine.name}</h1>
        {medicine.genericName && <p className="medicine-details-generic">{medicine.genericName}</p>}
      </header>

      <div className="medicine-details-layout">
        <aside className="medicine-details-sidebar">
          <div className="medicine-details-media">
            {medicine.imageUrl
              ? <img src={medicine.imageUrl} alt={medicine.name} style={imageStyle} />
              : <Pill size={54} aria-hidden="true" />}
            {availability && (
              <span className={`medicine-details-availability ${availability === 'AVAILABLE' ? 'is-available' : 'is-unavailable'}`}>
                <PackageCheck size={14} />
                {availability === 'AVAILABLE' ? 'Available' : 'Unavailable'}
              </span>
            )}
          </div>

          <GlassCard className="medicine-details-purchase">
            <div className="medicine-details-price">
              <span>Catalogue price</span>
              {price ? <strong>{price}</strong> : <strong className="medicine-details-price-unverified">Price not verified</strong>}
              {medicine.originalPrice !== null && medicine.originalPrice !== undefined && (
                <small>Original price: {formatPrice(medicine.originalPrice)}</small>
              )}
            </div>
            <AroggaOrderButton productUrl={medicine.aroggaProductUrl} />
            <p>You will continue to Arogga for checkout, payment and delivery.</p>
            {!hasSafeAroggaUrl && <small className="medicine-details-order-warning">A valid Arogga product URL is not available for this medicine.</small>}
          </GlassCard>

          <GlassCard className="medicine-details-source">
            <div className="medicine-details-source-icon"><ShieldCheck size={17} /></div>
            <div>
              <small>Catalogue source</small>
              <strong>{medicine.dataSource === 'AROGGA_FEED' ? 'Authorized Arogga feed' : 'Admin-managed catalogue'}</strong>
            </div>
            <div className="medicine-details-source-date">
              <CalendarCheck size={15} />
              <span><small>Last verified</small><strong>{formatDate(medicine.dataVerifiedAt)}</strong></span>
            </div>
          </GlassCard>
        </aside>

        <div className="medicine-details-content">
          <GlassCard className="medicine-details-facts-card">
            <div className="medicine-details-section-heading">
              <span className="medicine-details-section-icon"><FlaskConical size={17} /></span>
              <div><h2>Medicine overview</h2><p>Key product information at a glance</p></div>
            </div>
            <div className="medicine-details-facts">
              {medicine.brand && <div><BadgeCheck size={17} /><span><small>Brand</small><strong>{medicine.brand}</strong></span></div>}
              {medicine.manufacturer && <div><Building2 size={17} /><span><small>Manufacturer</small><strong>{medicine.manufacturer}</strong></span></div>}
              {(medicine.strength || medicine.dosageForm) && (
                <div><FlaskConical size={17} /><span><small>Strength / form</small><strong>{[medicine.strength, medicine.dosageForm].filter(Boolean).join(' · ')}</strong></span></div>
              )}
              <div><ShieldCheck size={17} /><span><small>Prescription</small><strong>{medicine.prescriptionRequired ? 'Required' : 'Not required'}</strong></span></div>
            </div>
          </GlassCard>

          <GlassCard className="medicine-details-description-card">
            <div className="medicine-details-section-heading">
              <span className="medicine-details-section-icon"><Pill size={17} /></span>
              <div><h2>Product information</h2><p>Details provided for this medicine</p></div>
            </div>
            <p className="medicine-details-description">
              {medicine.description || 'No additional product information is available.'}
            </p>
          </GlassCard>
        </div>
      </div>
    </div>
  )
}

export default MedicineDetails
