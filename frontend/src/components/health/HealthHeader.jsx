import { Lock, PencilLine, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'

function HealthHeader() {
  return (
    <header className="health-dashboard-header flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-cyan-100/80">
          <Lock size={14} aria-hidden="true" />
          <Shield size={13} aria-hidden="true" />
          Private health information
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.05em] text-white sm:text-4xl">Health records</h1>
        <p className="mt-2 max-w-xl text-sm text-slate-300 sm:text-base">
          Manage your medical history, reports and medications in one secure place.
        </p>
      </div>

      <Link to="/health/setup" className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-4 py-2.5 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 sm:w-auto">
        <PencilLine size={15} aria-hidden="true" />
        Setup health
      </Link>
    </header>
  )
}

export default HealthHeader
