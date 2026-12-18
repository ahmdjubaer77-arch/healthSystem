import ThemedSelect from '../common/ThemedSelect'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Ambulance, ArrowRight, Building2, Droplet, MapPin, Pill, Search, Stethoscope } from 'lucide-react'
import GlassCard from '../common/GlassCard'
import { getPublicBangladeshLocations, getPublicLocationOptions } from '../../services/api'
import { useLanguage } from '../../context/LanguageContext'

const ROUTES = {
  hospitals: '/hospitals',
  medicines: '/medicines',
  blood: '/blood',
  doctors: '/doctors',
  ambulance: '/ambulances',
}

const EMPTY_LOCATION_OPTIONS = { divisions: [], districts: [], upazilas: [], areas: [] }

const SERVICE_PRESENTATION = [
  { id: 'hospitals', titleKey: 'hospitals', title: 'Hospitals', detailKey: 'homeFindCareNearby', detail: 'Find care nearby', Icon: Building2 },
  { id: 'medicines', titleKey: 'medicines', title: 'Medicines', detailKey: 'homeSearchMedicines', detail: 'Search medicines', Icon: Pill },
  { id: 'blood', titleKey: 'blood', title: 'Blood', detailKey: 'homeBloodSupport', detail: 'Find blood support', Icon: Droplet },
  { id: 'doctors', titleKey: 'doctors', title: 'Doctors', detailKey: 'homeMeetSpecialist', detail: 'Meet a specialist', Icon: Stethoscope },
  { id: 'ambulance', titleKey: 'emergency', title: 'Emergency', detailKey: 'homeArrangeTransport', detail: 'Arrange transport', Icon: Ambulance },
]

function createLocationSuggestions(divisions) {
  return divisions.flatMap((division) => {
    const divisionPath = { division: division.name, district: '', upazila: '' }
    return [
      { value: division.name, name: division.name, location: divisionPath, kind: 'division' },
      ...division.districts.flatMap((district) => {
        const districtPath = { division: division.name, district: district.name, upazila: '' }
        return [
          { value: `${district.name} · ${division.name}`, name: district.name, location: districtPath, kind: 'district' },
          ...district.upazilas.map((upazila) => ({
            value: `${upazila} · ${district.name}, ${division.name}`,
            name: upazila,
            location: { ...districtPath, upazila },
            kind: 'upazila',
          })),
        ]
      }),
    ]
  })
}

function QuickSearch() {
  const navigate = useNavigate()
  const { language, t } = useLanguage()
  const [selectedCategory, setSelectedCategory] = useState('hospitals')
  const [location, setLocation] = useState({ division: '', district: '', upazila: '', area: '' })
  const [locationQuery, setLocationQuery] = useState('')
  const [locationSearchError, setLocationSearchError] = useState('')
  const [locationSuggestions, setLocationSuggestions] = useState([])
  const [locationSuggestionsError, setLocationSuggestionsError] = useState('')
  const [options, setOptions] = useState(EMPTY_LOCATION_OPTIONS)
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [optionsError, setOptionsError] = useState('')
  const [optionsReloadKey, setOptionsReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLocationSuggestionsError('')
    getPublicBangladeshLocations().then((result) => {
      if (!Array.isArray(result?.divisions) || result.divisions.some((division) => (
        typeof division.name !== 'string'
        || !Array.isArray(division.districts)
        || division.districts.some((district) => (
          typeof district.name !== 'string'
          || !Array.isArray(district.upazilas)
          || district.upazilas.some((upazila) => typeof upazila !== 'string')
        ))
      ))) {
        throw new Error('The location service returned invalid suggestions.')
      }
      if (active) setLocationSuggestions(createLocationSuggestions(result.divisions))
    }).catch((error) => {
      if (active) setLocationSuggestionsError(error.message)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (selectedCategory === 'medicines') {
      setOptions(EMPTY_LOCATION_OPTIONS)
      setOptionsError('')
      setLoadingOptions(false)
      return () => { active = false }
    }

    setLoadingOptions(true)
    setOptionsError('')
    setOptions(EMPTY_LOCATION_OPTIONS)
    getPublicLocationOptions(selectedCategory, { division: location.division, district: location.district, upazila: location.upazila })
      .then((result) => {
        const fields = ['divisions', 'districts', 'upazilas', 'areas']
        if (!result || fields.some((field) => !Array.isArray(result[field]))) {
          throw new Error('The location service returned invalid options.')
        }
        if (active) setOptions(result)
      })
      .catch((error) => { if (active) setOptionsError(error.message) })
      .finally(() => { if (active) setLoadingOptions(false) })
    return () => { active = false }
  }, [location.division, location.district, location.upazila, optionsReloadKey, selectedCategory])

  const selectCategory = (category) => {
    setSelectedCategory(category)
    setLocation({ division: '', district: '', upazila: '', area: '' })
    setLocationQuery('')
    setLocationSearchError('')
  }

  const updateLocation = (field, value) => {
    setLocation((current) => {
      if (field === 'division') return { division: value, district: '', upazila: '', area: '' }
      if (field === 'district') return { ...current, district: value, upazila: '', area: '' }
      if (field === 'upazila') return { ...current, upazila: value, area: '' }
      return { ...current, [field]: value }
    })
  }

  const handleSearch = (event) => {
    event.preventDefault()
    if (!ROUTES[selectedCategory]) return

    const query = locationQuery.trim()
    const params = new URLSearchParams()
    if (selectedCategory === 'medicines') {
      if (query) params.set('q', query)
    } else {
      params.set('category', selectedCategory)
      let selectedLocation = location
      if (query) {
        const normalizedQuery = query.toLocaleLowerCase('en')
        const exactMatch = locationSuggestions.find((item) => item.value.toLocaleLowerCase('en') === normalizedQuery)
        const nameMatches = locationSuggestions.filter((item) => item.name.toLocaleLowerCase('en') === normalizedQuery)
        const match = exactMatch || nameMatches.find((item) => item.kind === 'division') || (nameMatches.length === 1 ? nameMatches[0] : null)
        if (!match) {
          setLocationSearchError(locationSuggestionsError
            ? t('homeLocationSuggestionsUnavailable', 'Location suggestions are unavailable. Use the detailed filters instead.')
            : t('homeLocationNoMatch', 'Choose a location from the suggestions, or use the detailed filters.'))
          return
        }
        selectedLocation = match.location
      }
      Object.entries(selectedLocation).forEach(([key, value]) => {
        if (value) params.set(key, value)
      })
    }
    const search = params.toString()
    navigate(`${ROUTES[selectedCategory]}${search ? `?${search}` : ''}`)
  }

  const updateLocationSearch = (value) => {
    setLocationQuery(value)
    setLocationSearchError('')
  }

  return (
    <GlassCard id="quick-access" className="quick-access-shell">
      <form onSubmit={handleSearch} className="quick-access-content">
        <div className="quick-access-heading">
          <div>
            <p className="quick-access-eyebrow">{t('homeDirectoryKicker', 'Healthcare Directory')}</p>
            <h2>
              {language === 'en' ? (
                <>Find <span>Health Care</span><br />Near You</>
              ) : t('homeSearchTitle', 'কাছাকাছি স্বাস্থ্যসেবা খুঁজুন')}
            </h2>
            <p>{t('homeSearchDescription', 'Hospitals, doctors, medicines and more in your area.')}</p>
          </div>

          <div className="quick-location-search">
            <label className="quick-location-search-field">
              <MapPin size={17} aria-hidden="true" />
              <span className="sr-only">
                {selectedCategory === 'medicines'
                  ? t('medicineSearchPlaceholder', 'Search by medicine name')
                  : t('homeLocationSearchPlaceholder', 'Enter your location, such as Barishal')}
              </span>
              <input
                type="search"
                value={locationQuery}
                onChange={(event) => updateLocationSearch(event.target.value)}
                placeholder={selectedCategory === 'medicines'
                  ? t('medicineSearchPlaceholder', 'Search by medicine name')
                  : t('homeLocationSearchPlaceholder', 'Enter your location (e.g. Barishal)')}
                list={selectedCategory === 'medicines' ? undefined : 'quick-location-suggestions'}
                aria-describedby={locationSearchError ? 'quick-location-search-error' : undefined}
              />
            </label>
            {selectedCategory !== 'medicines' && (
              <datalist id="quick-location-suggestions">
                {locationSuggestions.map((item) => <option key={item.value} value={item.value} />)}
              </datalist>
            )}
            <button type="submit" className="quick-location-submit">
              <Search size={16} aria-hidden="true" />
              <span>{t('homeSearch', 'Search')}</span>
            </button>
          </div>
        </div>

        <div className="quick-service-grid" role="group" aria-label={t('homeChooseService', 'Choose a healthcare service')}>
          {SERVICE_PRESENTATION.map(({ id, titleKey, title, detailKey, detail, Icon }) => {
            const isSelected = selectedCategory === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectCategory(id)}
                className={`quick-service-card ${isSelected ? 'is-selected' : ''}`}
              >
                <span className="quick-service-icon"><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                <span className="quick-service-copy">
                  <span className="quick-service-title">{t(titleKey, title)}</span>
                  <span className="quick-service-detail">{t(detailKey, detail)}</span>
                </span>
                <ArrowRight size={16} className="quick-service-indicator" aria-hidden="true" />
              </button>
            )
          })}
        </div>

        {selectedCategory !== 'medicines' && (
          <details className="quick-location-advanced">
            <summary>{t('homeLocationAdvanced', 'Refine by division, district, and upazila')}</summary>
            <div className="quick-location-panel">
              <div className="quick-location-fields">
                <label className="quick-location-field" htmlFor="quick-division">
                  <span>{t('division', 'Division')}</span>
                  <ThemedSelect
                    id="quick-division"
                    value={location.division}
                    onChange={(event) => updateLocation('division', event.target.value)}
                    disabled={loadingOptions || options.divisions.length === 0}
                  >
                    <option value="">{t('homeAnyDivision', 'Any division')}</option>
                    {options.divisions.map((item) => <option key={item} value={item}>{item}</option>)}
                  </ThemedSelect>
                </label>

                <label className="quick-location-field" htmlFor="quick-district">
                  <span>{t('district', 'District')}</span>
                  <ThemedSelect
                    id="quick-district"
                    value={location.district}
                    onChange={(event) => updateLocation('district', event.target.value)}
                    disabled={loadingOptions || !location.division || options.districts.length === 0}
                  >
                    <option value="">{t('homeAnyDistrict', 'Any district')}</option>
                    {options.districts.map((item) => <option key={item} value={item}>{item}</option>)}
                  </ThemedSelect>
                </label>

                <label className="quick-location-field" htmlFor="quick-upazila">
                  <span>{t('upazila', 'Upazila')}</span>
                  <ThemedSelect
                    id="quick-upazila"
                    value={location.upazila}
                    onChange={(event) => updateLocation('upazila', event.target.value)}
                    disabled={loadingOptions || !location.district || options.upazilas.length === 0}
                  >
                    <option value="">{t('homeAnyUpazila', 'Any upazila')}</option>
                    {options.upazilas.map((item) => <option key={item} value={item}>{item}</option>)}
                  </ThemedSelect>
                </label>

                <label className="quick-location-field" htmlFor="quick-area">
                  <span>{t('area', 'Area')}</span>
                  <ThemedSelect
                    id="quick-area"
                    value={location.area}
                    onChange={(event) => updateLocation('area', event.target.value)}
                    disabled={selectedCategory !== 'ambulance' || loadingOptions || !location.upazila || options.areas.length === 0}
                  >
                    <option value="">{selectedCategory === 'ambulance' ? t('homeAnyServiceArea', 'Any service area') : t('homeUnavailable', 'Not available')}</option>
                    {options.areas.map((item) => <option key={item} value={item}>{item}</option>)}
                  </ThemedSelect>
                </label>
              </div>
              {optionsError && (
                <p role="alert" className="quick-location-message is-error">
                  <span>{optionsError}</span>
                  <button type="button" onClick={() => setOptionsReloadKey((current) => current + 1)}>
                    {t('homeRetryOptions', 'Retry location options')}
                  </button>
                </p>
              )}
              {!loadingOptions && !optionsError && options.divisions.length === 0 && (
                <p role="status" className="quick-location-message">
                  {t('homeLocationOptionsEmpty', 'Location filters are not available for this service yet. Search without a location.')}
                </p>
              )}
            </div>
          </details>
        )}

        {locationSearchError && (
          <p id="quick-location-search-error" role="alert" className="quick-location-message is-error">
            {locationSearchError}
          </p>
        )}
      </form>
    </GlassCard>
  )
}

export default QuickSearch
