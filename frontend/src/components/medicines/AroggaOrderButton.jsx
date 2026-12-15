import { useEffect, useRef, useState } from 'react'
import { ExternalLink, LoaderCircle } from 'lucide-react'
import { getSafeAroggaProductUrl } from '../../utils/arogga-url'

function AroggaOrderButton({ productUrl, className = '' }) {
  const [isRedirecting, setIsRedirecting] = useState(false)
  const timerRef = useRef(null)
  const safeUrl = getSafeAroggaProductUrl(productUrl)
  const buttonLabel = (
    <span className="arogga-order-button-label">
      <span className="arogga-order-button-label-full">
        {isRedirecting ? 'Opening Arogga…' : 'Order on Arogga'}
      </span>
      <span className="arogga-order-button-label-short">
        {isRedirecting ? 'Opening' : 'Order'}
      </span>
    </span>
  )

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
  }, [])

  const openArogga = () => {
    if (!safeUrl || isRedirecting) return
    setIsRedirecting(true)
    window.open(safeUrl, '_blank', 'noopener,noreferrer')
    timerRef.current = window.setTimeout(() => setIsRedirecting(false), 350)
  }

  if (!safeUrl) {
    return (
      <button type="button" disabled className={`arogga-order-button is-disabled ${className}`.trim()}>
        <ExternalLink size={11} strokeWidth={1.7} aria-hidden="true" />
        {buttonLabel}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={openArogga}
      disabled={isRedirecting}
      className={`arogga-order-button ${className}`.trim()}
      aria-label="Order on Arogga in a new tab"
    >
      {isRedirecting
        ? <LoaderCircle size={11} strokeWidth={1.7} className="arogga-order-spinner" aria-hidden="true" />
        : <ExternalLink size={11} strokeWidth={1.7} aria-hidden="true" />}
      {buttonLabel}
    </button>
  )
}

export default AroggaOrderButton
