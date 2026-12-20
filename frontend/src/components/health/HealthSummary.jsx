import { ArrowRight, FileText, FlaskConical, Pill } from 'lucide-react'
import GlassCard from '../common/GlassCard'

const iconMap = { FileText, FlaskConical, Pill }
const featuredSummaryIds = ['records', 'medications', 'prescriptions', 'reports']

function HealthSummary({ summaryItems }) {
  const featuredItems = featuredSummaryIds
    .map((id) => summaryItems.find((item) => item.id === id))
    .filter(Boolean)

  return (
    <section aria-label="Health record shortcuts">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {featuredItems.map((item) => {
          const Icon = iconMap[item.icon] || FileText

          return (
            <a
              key={item.id}
              href={`#${item.target}`}
              aria-label={`View ${item.count} ${item.label.toLowerCase()}`}
              className="group block min-w-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              <GlassCard className="flex h-full min-w-0 items-center gap-3 p-3.5 transition duration-200 group-hover:border-cyan-300/40 group-focus-visible:border-cyan-300/50 sm:p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-100">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-slate-400">
                    {item.count} {item.count === 1 ? 'item' : 'items'}
                  </span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-cyan-200" aria-hidden="true" />
              </GlassCard>
            </a>
          )
        })}
      </div>
    </section>
  )
}

export default HealthSummary
