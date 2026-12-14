import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Clock3, Droplets, MapPin, MessageCircle, Phone, X } from 'lucide-react'
import GlassCard from '../common/GlassCard'

const urgencyLabels = {
  STANDARD: 'Standard',
  URGENT: 'Urgent',
  CRITICAL: 'Critical',
}

function formatDate(value) {
  if (!value) return 'Time not provided'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Time not provided' : date.toLocaleString()
}

function formatWhatsAppNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('880')) return digits
  if (digits.startsWith('0')) return `880${digits.slice(1)}`
  return digits
}

function BloodRequestCard({ request }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const closeButtonRef = useRef(null)
  const closeTimerRef = useRef(null)
  const isClosingRef = useRef(false)
  const phone = request.contactPhone
  const whatsappNumber = formatWhatsAppNumber(phone)
  const location = [request.hospitalName, request.upazila, request.district, request.division]
    .filter(Boolean)
    .join(' · ')
  const urgency = urgencyLabels[request.urgency] || urgencyLabels.STANDARD
  const urgencyClass = request.urgency === 'CRITICAL'
    ? 'is-critical'
    : request.urgency === 'URGENT'
      ? 'is-urgent'
      : 'is-standard'

  const closeModal = useCallback(() => {
    if (isClosingRef.current) return
    isClosingRef.current = true
    setIsClosing(true)
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false)
      setIsClosing(false)
      isClosingRef.current = false
    }, 220)
  }, [])

  useEffect(() => {
    if (!isOpen) return undefined

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeModal()
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    window.requestAnimationFrame(() => closeButtonRef.current?.focus())

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    }
  }, [closeModal, isOpen])

  const modal = isOpen ? createPortal(
    <div
      className={`blood-request-modal-backdrop ${isClosing ? 'is-closing' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal()
      }}
    >
      <GlassCard
        as="section"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`blood-request-title-${request.id}`}
        className="blood-request-modal"
      >
        <header className="blood-request-modal-header">
          <div>
            <p>Blood request details</p>
            <h2 id={`blood-request-title-${request.id}`}>{request.bloodGroup} blood request</h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeModal}
            className="blood-request-modal-close"
            aria-label="Close blood request details"
          >
            <X size={18} />
          </button>
        </header>

        <div className="blood-request-modal-summary">
          <div>
            <Droplets size={18} aria-hidden="true" />
            <span><small>Requirement</small><strong>{request.quantity} {request.unit} required</strong></span>
          </div>
          <div>
            <Clock3 size={18} aria-hidden="true" />
            <span><small>Required by</small><strong>{formatDate(request.requiredAt)}</strong></span>
          </div>
        </div>

        <div className="blood-request-modal-location">
          <MapPin size={17} aria-hidden="true" />
          <span>
            <small>Care location</small>
            <strong>{location || 'Location not listed'}</strong>
          </span>
        </div>

        <div className="blood-request-modal-meta">
          <span><small>Urgency</small><strong>{urgency}</strong></span>
          {request.contactPerson && <span><small>Contact person</small><strong>{request.contactPerson}</strong></span>}
        </div>

        <div className="blood-request-modal-contact">
          <p>Contact the requester</p>
          {phone ? (
            <div className="blood-request-contact-options">
              <a href={`tel:${phone}`} className="blood-request-contact-option is-phone">
                <Phone size={18} aria-hidden="true" />
                <span><small>Call</small><strong>{phone}</strong></span>
              </a>
              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="blood-request-contact-option is-whatsapp"
              >
                <MessageCircle size={18} aria-hidden="true" />
                <span><small>WhatsApp</small><strong>Send message</strong></span>
              </a>
            </div>
          ) : (
            <p className="blood-request-contact-unavailable">Phone number is not available for this request.</p>
          )}
        </div>
      </GlassCard>
    </div>,
    document.body,
  ) : null

  return (
    <>
      <GlassCard
        as="button"
        type="button"
        onClick={() => {
          isClosingRef.current = false
          setIsClosing(false)
          setIsOpen(true)
        }}
        aria-haspopup="dialog"
        aria-label={`View ${request.bloodGroup} blood request details`}
        className="blood-request-card"
      >
        <div className="blood-request-card-header">
          <div className="blood-request-blood">
            <span className="blood-request-blood-icon" aria-hidden="true"><Droplets size={19} /></span>
            <span>
              <small>Blood group</small>
              <strong>{request.bloodGroup}</strong>
            </span>
          </div>
          <span className={`blood-request-urgency ${urgencyClass}`}>{urgency}</span>
        </div>

        <div className="blood-request-card-summary">
          <span><Droplets size={14} aria-hidden="true" />{request.quantity} {request.unit} required</span>
          <span><MapPin size={14} aria-hidden="true" />{request.hospitalName || request.upazila || request.district || 'Location not listed'}</span>
        </div>

        <div className="blood-request-card-footer">
          <span>View details</span>
          <ArrowRight size={15} aria-hidden="true" />
        </div>
      </GlassCard>
      {modal}
    </>
  )
}

export default BloodRequestCard
