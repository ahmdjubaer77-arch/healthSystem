import { useState } from 'react'
import { Map, MapPin, Navigation, Search, SlidersHorizontal, X } from 'lucide-react'
import GlassCard from '../common/GlassCard'

function HospitalSearch({ query, onQueryChange, filters, onFilterChange, onSearch }) {
  const [activeFilter, setActiveFilter] = useState(null)
  const filterOptions = [
    { key: 'division', label: 'Division', icon: Map },
    { key: 'district', label: 'District', icon: MapPin },
    { key: 'upazila', label: 'Upazila', icon: Navigation },
  ]
  const activeOption = filterOptions.find((option) => option.key === activeFilter)

  const toggleFilter = (key) => {
    setActiveFilter((current) => current === key ? null : key)
  }

  return (
    <GlassCard
      as="form"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch()
      }}
      className="directory-search-panel hospital-search-panel"
    >
      <div className="directory-panel-heading mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-100/80">Search hospital</p>
        <h2 className="mt-2 text-2xl font-bold text-white">Find a hospital</h2>
      </div>

      <div className="hospital-search-toolbar">
        <label className="hospital-search-field">
          <span className="directory-field-label mb-2 block text-xs uppercase tracking-[0.14em] text-slate-300">Hospital name</span>
          <div className="hospital-search-input">
            <span className="hospital-search-icon" aria-hidden="true">
              <Search size={19} />
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search by hospital name or location"
              aria-label="Search hospitals"
            />
            {query && (
              <button
                type="button"
                className="hospital-search-clear"
                onClick={() => onQueryChange('')}
                aria-label="Clear hospital search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </label>
      </div>

      <div className="hospital-filter-tray">
        <div className="hospital-filter-heading">
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>Location filters</span>
        </div>
        <div className="hospital-filter-icons">
        {filterOptions.map((item) => {
          const FilterIcon = item.icon
          const isActive = activeFilter === item.key

          return (
          <button
            key={item.key}
            type="button"
            className={`hospital-filter-icon ${isActive ? 'is-active' : ''}`}
            onClick={() => toggleFilter(item.key)}
            aria-label={`Filter by ${item.label.toLowerCase()}`}
            aria-expanded={isActive}
          >
            <FilterIcon size={17} aria-hidden="true" />
          </button>
          )
        })}
        </div>

        {activeOption && (
          <label className="hospital-active-filter">
            <span className="directory-field-label">{activeOption.label}</span>
            <input
              value={filters[activeOption.key] || ''}
              onChange={(event) => onFilterChange(activeOption.key, event.target.value)}
              placeholder={`Filter by ${activeOption.label.toLowerCase()}`}
              aria-label={`Filter by ${activeOption.label.toLowerCase()}`}
              autoFocus
            />
          </label>
        )}

        <div className="directory-search-grid hospital-filter-grid hospital-desktop-filter-grid">
        {filterOptions.map((item) => (
          <label key={item.key} className="directory-filter-field hospital-filter-field">
            <span className="directory-field-label mb-2 block text-xs uppercase tracking-[0.14em] text-slate-300">{item.label}</span>
            <input
              value={filters[item.key] || ''}
              onChange={(event) => onFilterChange(item.key, event.target.value)}
              placeholder={`Filter by ${item.label.toLowerCase()}`}
              aria-label={`Filter by ${item.label.toLowerCase()}`}
            />
          </label>
        ))}
        </div>
      </div>
    </GlassCard>
  )
}

export default HospitalSearch
