import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BadgeCheck, Building2, ChevronLeft, ChevronRight, FlaskConical, LayoutGrid, Pill, Scale } from 'lucide-react'
import { Link } from 'react-router-dom'
import SectionHeader from '../components/common/SectionHeader'
import ThemedSelect from '../components/common/ThemedSelect'
import LoadingState from '../components/common/LoadingState'
import ErrorState from '../components/common/ErrorState'
import EmptyState from '../components/common/EmptyState'
import DirectorySearchPanel from '../components/common/DirectorySearchPanel'
import MedicineCard from '../components/medicines/MedicineCard'
import {
  getMedicineCatalogue,
  getMedicineCatalogueCategories,
} from '../services/api'
import { useLanguage } from '../context/LanguageContext'

const PAGE_SIZE = 100
const EMPTY_FILTERS = {
  category: '',
  brand: '',
  manufacturer: '',
  genericName: '',
  strength: '',
  dosageForm: '',
}

function MedicineCategoryRow({ category, medicines }) {
  const rowRef = useRef(null)

  const scrollRow = (direction) => {
    rowRef.current?.scrollBy({
      left: direction * Math.max(320, rowRef.current.clientWidth * 0.75),
      behavior: 'smooth',
    })
  }

  return (
    <section className="medicine-category-row" aria-labelledby={`medicine-category-${encodeURIComponent(category)}`}>
      <header className="medicine-category-row-header">
        <h2 id={`medicine-category-${encodeURIComponent(category)}`}>{category}</h2>
        <div className="medicine-category-row-actions">
          <Link to={`/medicines?category=${encodeURIComponent(category)}`} className="medicine-category-row-view-all">
            View all
          </Link>
          <button type="button" onClick={() => scrollRow(-1)} aria-label={`Scroll ${category} medicines left`}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" onClick={() => scrollRow(1)} aria-label={`Scroll ${category} medicines right`}>
            <ChevronRight size={18} />
          </button>
        </div>
      </header>
      <div ref={rowRef} className="medicine-category-row-track">
        {medicines.map((medicine) => (
          <div className="medicine-category-row-item" key={medicine.id}>
            <MedicineCard medicine={medicine} />
          </div>
        ))}
      </div>
    </section>
  )
}

function Medicines() {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchText, setSearchText] = useState(searchParams.get('q') || '')
  const [filterValues, setFilterValues] = useState(() => ({
    category: searchParams.get('category') || '',
    brand: searchParams.get('brand') || '',
    manufacturer: searchParams.get('manufacturer') || '',
    genericName: searchParams.get('genericName') || '',
    strength: searchParams.get('strength') || '',
    dosageForm: searchParams.get('dosageForm') || '',
  }))
  const [submittedFilters, setSubmittedFilters] = useState(() => ({
    q: searchParams.get('q') || '',
    category: searchParams.get('category') || '',
    brand: searchParams.get('brand') || '',
    manufacturer: searchParams.get('manufacturer') || '',
    genericName: searchParams.get('genericName') || '',
    strength: searchParams.get('strength') || '',
    dosageForm: searchParams.get('dosageForm') || '',
  }))
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest')
  const [page, setPage] = useState(1)
  const [records, setRecords] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, pages: 0 })
  const [categories, setCategories] = useState([])
  const [categoryError, setCategoryError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setCategoryError('')
    getMedicineCatalogueCategories()
      .then((result) => { if (active) setCategories(Array.isArray(result) ? result : []) })
      .catch((requestError) => {
        if (active) {
          setCategories([])
          setCategoryError(requestError.message)
        }
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getMedicineCatalogue({ ...submittedFilters, sort, page, limit: PAGE_SIZE })
      .then((result) => {
        if (!Array.isArray(result?.medicines) || !result?.pagination) {
          throw new Error('The medicine catalogue returned invalid listing data.')
        }
        if (!active) return
        setRecords(result.medicines)
        setPagination(result.pagination)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [page, reloadKey, sort, submittedFilters])

  const updateParams = (nextFilters, nextSort = sort) => {
    const params = new URLSearchParams()
    Object.entries(nextFilters).forEach(([key, value]) => {
      if (value) params.set(key, value)
    })
    if (nextSort && nextSort !== 'newest') params.set('sort', nextSort)
    setSearchParams(params, { replace: true })
  }

  const submitSearch = (event) => {
    event?.preventDefault()
    const nextFilters = {
      q: searchText.trim(),
      ...filterValues,
    }
    setSubmittedFilters(nextFilters)
    setPage(1)
    updateParams(nextFilters)
  }

  const clearFilters = () => {
    setSearchText('')
    setFilterValues(EMPTY_FILTERS)
    setSubmittedFilters({ q: '', ...EMPTY_FILTERS })
    setSort('newest')
    setPage(1)
    setSearchParams({}, { replace: true })
  }

  const selectCategory = (category) => {
    const nextFilterValues = { ...filterValues, category }
    const nextFilters = { q: searchText.trim(), ...nextFilterValues }
    setFilterValues(nextFilterValues)
    setSubmittedFilters(nextFilters)
    setPage(1)
    updateParams(nextFilters)
  }

  const changeSort = (value) => {
    setSort(value)
    setPage(1)
    updateParams(submittedFilters, value)
  }

  return (
    <div className="medicine-catalogue-page">
      <SectionHeader
        kicker={t('medicines', 'Medicines')}
        title="Medicine catalogue"
        subtitle="Browse authorized, admin-managed medicine information and continue to Arogga for purchase."
      />

      <DirectorySearchPanel
        searchValue={searchText}
        onSearchChange={setSearchText}
        searchLabel="Medicine name"
        searchPlaceholder="Search medicine name"
        filterOptions={[
          { key: 'category', label: 'Category', icon: LayoutGrid },
          { key: 'brand', label: 'Brand', icon: BadgeCheck },
          { key: 'manufacturer', label: 'Manufacturer', icon: Building2 },
          { key: 'genericName', label: 'Generic name', icon: FlaskConical },
          { key: 'strength', label: 'Strength', icon: Scale },
          { key: 'dosageForm', label: 'Dosage form', icon: Pill },
        ]}
        filters={filterValues}
        onFilterChange={(field, value) => setFilterValues((current) => ({ ...current, [field]: value }))}
        onSearch={submitSearch}
        onClear={clearFilters}
        actionLabel="Search"
        heading="Find a medicine"
        description="Search by name, generic name, brand, manufacturer or dosage."
      />

      {categories.length > 0 && (
        <nav className="medicine-category-nav" aria-label="Medicine categories">
          <button type="button" onClick={() => selectCategory('')} className={!submittedFilters.category ? 'is-active' : ''}>All</button>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => selectCategory(category)}
              className={submittedFilters.category === category ? 'is-active' : ''}
            >
              {category}
            </button>
          ))}
        </nav>
      )}

      {categoryError && <p className="medicine-category-error" role="alert">{categoryError}</p>}

      <div className="medicine-catalogue-toolbar">
        <p>{pagination.total} medicine{pagination.total === 1 ? '' : 's'}</p>
        <label>
          <span>Sort</span>
          <ThemedSelect value={sort} onChange={(event) => changeSort(event.target.value)}>
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="priceAsc">Price: low to high</option>
            <option value="priceDesc">Price: high to low</option>
          </ThemedSelect>
        </label>
      </div>

      {error && <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} />}
      {loading && <LoadingState label="Loading medicine catalogue" />}
      {!loading && !error && records.length === 0 && (
        <EmptyState title="No medicines found" description="Try another name or remove a filter." />
      )}
      {!loading && !error && records.length > 0 && (
        <>
          <div className="medicine-category-rows">
            {Object.entries(
              records.reduce((groups, medicine) => {
                const category = medicine.category?.trim() || 'Other medicines'
                if (!groups[category]) groups[category] = []
                groups[category].push(medicine)
                return groups
              }, {}),
            ).map(([category, medicines]) => (
              <MedicineCategoryRow key={category} category={category} medicines={medicines} />
            ))}
          </div>
          <div className="medicine-catalogue-pagination">
            <span>{pagination.total} products · Page {pagination.page} of {Math.max(pagination.pages, 1)}</span>
            <div>
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <button type="button" disabled={page >= pagination.pages || loading} onClick={() => setPage((current) => current + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default Medicines
