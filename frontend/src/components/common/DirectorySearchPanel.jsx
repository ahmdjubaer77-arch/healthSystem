import { useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import GlassCard from './GlassCard'

function DirectorySearchPanel({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  searchLabel,
  filterOptions = [],
  filters = {},
  onFilterChange,
  onClear,
  onSearch,
  actionLabel,
  heading,
  description,
}) {
  const [activeFilter, setActiveFilter] = useState(null)
  const activeOption = filterOptions.find((option) => option.key === activeFilter)
  const submitSearch = (event) => {
    event.preventDefault()
    onSearch?.(event)
  }

  return (
    <GlassCard as="form" onSubmit={submitSearch} className="directory-search-panel unified-search-panel">
      {(heading || description) && (
        <div className="directory-panel-heading unified-search-heading">
          {heading && <h2>{heading}</h2>}
          {description && <p>{description}</p>}
        </div>
      )}

      <div className="unified-search-toolbar">
        <label className="unified-search-field">
          <span className="directory-field-label">{searchLabel}</span>
          <div className="unified-search-input">
            <span className="unified-search-icon" aria-hidden="true"><Search size={19} /></span>
            <input
              type="search"
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchLabel}
            />
            {searchValue && (
              <button type="button" className="unified-search-clear" onClick={() => onSearchChange('')} aria-label="Clear search">
                <X size={15} />
              </button>
            )}
          </div>
        </label>
      </div>

      {filterOptions.length > 0 && (
        <div className="unified-filter-tray">
          <div className="unified-filter-heading">
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Filters</span>
          </div>

          <div className="unified-filter-icons">
            {filterOptions.map((option) => {
              const FilterIcon = option.icon
              const isActive = activeFilter === option.key
              return (
                <button
                  key={option.key}
                  type="button"
                  className={`unified-filter-icon ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveFilter((current) => current === option.key ? null : option.key)}
                  aria-label={`Filter by ${option.label.toLowerCase()}`}
                  aria-expanded={isActive}
                >
                  <FilterIcon size={17} aria-hidden="true" />
                </button>
              )
            })}
          </div>

          {activeOption && (
            <label className="unified-active-filter">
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

          <div className="unified-desktop-filter-grid">
            {filterOptions.map((option) => (
              <label key={option.key} className="unified-desktop-filter-field">
                <span>{option.label}</span>
                <input
                  value={filters[option.key] || ''}
                  onChange={(event) => onFilterChange(option.key, event.target.value)}
                  placeholder={`Any ${option.label.toLowerCase()}`}
                  aria-label={`Filter by ${option.label.toLowerCase()}`}
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {(onSearch || onClear) && (
        <div className="unified-search-actions">
          {onClear && (
            <button type="button" onClick={onClear} className="unified-action-button unified-clear-action" aria-label="Clear filters">
              <X size={15} aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
          {onSearch && (
            <button type="submit" className="unified-action-button unified-primary-action">
              <Search size={15} aria-hidden="true" />
              <span>{actionLabel || 'Search'}</span>
            </button>
          )}
        </div>
      )}
    </GlassCard>
  )
}

export default DirectorySearchPanel
