import ThemedSelect from '../common/ThemedSelect'
import { LocateFixed, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import GlassCard from '../common/GlassCard'
import { getPublicBangladeshLocations, getPublicLocationOptions } from '../../services/api'
import { useLanguage } from '../../context/LanguageContext'

const LOCATION_FIELDS = ['division', 'district', 'upazila', 'area']

function LocationSelector({ selectedLocation, onChange }) {
  const { t } = useLanguage()
  const [divisions, setDivisions] = useState([])
  const [loadingDivisions, setLoadingDivisions] = useState(true)
  const [divisionsError, setDivisionsError] = useState('')
  const [divisionsReloadKey, setDivisionsReloadKey] = useState(0)
  const [areas, setAreas] = useState([])
  const [loadingAreas, setLoadingAreas] = useState(false)
  const [areasError, setAreasError] = useState('')
  const [areasReloadKey, setAreasReloadKey] = useState(0)
  const [isLocating, setIsLocating] = useState(false)
  const [permissionState, setPermissionState] = useState('Location has not been requested')

  useEffect(() => {
    let active = true
    setLoadingDivisions(true)
    setDivisionsError('')

    getPublicBangladeshLocations().then((result) => {
      if (!Array.isArray(result?.divisions) || result.divisions.some((division) => (
        typeof division.name !== 'string'
        || !Array.isArray(division.districts)
        || division.districts.some((district) => (
          typeof district.name !== 'string' || !Array.isArray(district.upazilas)
        ))
      ))) {
        throw new Error('The administrative-location service returned invalid options.')
      }
      if (active) setDivisions(result.divisions)
    }).catch((error) => {
      if (active) setDivisionsError(error.message)
    }).finally(() => {
      if (active) setLoadingDivisions(false)
    })

    return () => { active = false }
  }, [divisionsReloadKey])

  useEffect(() => {
    let active = true
    setAreas([])
    setAreasError('')
    if (!selectedLocation.upazila) {
      setLoadingAreas(false)
      return () => { active = false }
    }

    setLoadingAreas(true)
    getPublicLocationOptions('ambulance', {
      division: selectedLocation.division,
      district: selectedLocation.district,
      upazila: selectedLocation.upazila,
    }).then((result) => {
      if (!Array.isArray(result?.areas)) {
        throw new Error('The service-area lookup returned invalid options.')
      }
      if (active) setAreas(result.areas)
    }).catch((error) => {
      if (active) setAreasError(error.message)
    }).finally(() => {
      if (active) setLoadingAreas(false)
    })

    return () => { active = false }
  }, [areasReloadKey, selectedLocation.district, selectedLocation.division, selectedLocation.upazila])

  const selectedDivision = divisions.find((division) => division.name === selectedLocation.division)
  const selectedDistrict = selectedDivision?.districts.find((district) => district.name === selectedLocation.district)
  const districts = selectedDivision?.districts || []
  const upazilas = selectedDistrict?.upazilas || []

  const updateLocation = (field, value) => {
    const nextLocation = { ...selectedLocation, [field]: value, approx: '' }
    if (field === 'division') {
      nextLocation.district = ''
      nextLocation.upazila = ''
      nextLocation.area = ''
    } else if (field === 'district') {
      nextLocation.upazila = ''
      nextLocation.area = ''
    } else if (field === 'upazila') {
      nextLocation.area = ''
    }
    onChange(nextLocation)
  }

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      setPermissionState('Location is unavailable on this device')
      return
    }

    setIsLocating(true)
    setPermissionState('Requesting location permission…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onChange({
          ...selectedLocation,
          approx: `Approx. ${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)}`,
        })
        setPermissionState('Location captured on this device. Select the area fields manually; automatic address lookup is not configured.')
        setIsLocating(false)
      },
      (error) => {
        setPermissionState(error.code === 1
          ? 'Location permission was denied. You can still choose an area manually'
          : 'Unable to retrieve location. You can still choose an area manually')
        setIsLocating(false)
      },
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 },
    )
  }

  const selectedArea = selectedLocation.approx || LOCATION_FIELDS
    .map((field) => selectedLocation[field])
    .filter(Boolean)
    .join(', ') || 'No location selected'

  return (
    <GlassCard className="p-4 sm:p-5 lg:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-100/80">Location</p>
          <h2 className="mt-2 text-2xl font-bold text-white">Choose an area</h2>
          <p className="mt-1 text-sm text-slate-300">Location is not requested automatically.</p>
        </div>
        <button
          type="button"
          onClick={handleNearMe}
          disabled={isLocating}
          className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-2 text-sm font-semibold text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 disabled:cursor-wait disabled:opacity-60"
        >
          <LocateFixed size={14} aria-hidden="true" />
          {isLocating ? 'Locating…' : 'Use my location'}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { key: 'division', label: 'Division', placeholder: 'Choose a division', choices: divisions.map((item) => item.name), disabled: loadingDivisions || divisions.length === 0 },
          { key: 'district', label: 'District', placeholder: 'Choose a district', choices: districts.map((item) => item.name), disabled: loadingDivisions || !selectedDivision },
          { key: 'upazila', label: 'Upazila', placeholder: 'Choose an upazila', choices: upazilas, disabled: loadingDivisions || !selectedDistrict },
          { key: 'area', label: 'Service area', placeholder: 'Optional service area', choices: areas, disabled: loadingAreas || !selectedLocation.upazila || areas.length === 0 },
        ].map(({ key, label, placeholder, choices, disabled }) => (
          <label key={key} className="block text-sm text-slate-200">
            <span className="mb-2 block text-xs uppercase tracking-[0.14em] text-slate-300">{label}</span>
            <ThemedSelect
              value={selectedLocation[key] || ''}
              onChange={(event) => updateLocation(key, event.target.value)}
              disabled={disabled || choices.length === 0}
              className="w-full rounded-2xl border border-white/10 bg-slate-950/20 px-3 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-300/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">{placeholder}</option>
              {choices.map((item) => <option key={item} value={item}>{item}</option>)}
            </ThemedSelect>
          </label>
        ))}
      </div>

      {divisionsError && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-rose-200" role="alert">
          <span>{divisionsError}</span>
          <button type="button" onClick={() => setDivisionsReloadKey((current) => current + 1)} className="underline underline-offset-2">
            Retry location options
          </button>
        </div>
      )}

      {selectedLocation.upazila && !loadingAreas && !areasError && areas.length === 0 && (
        <p className="mt-4 text-sm text-slate-300" role="status">
          {t('emergencyNoAreas', 'No verified ambulance service areas are listed for this upazila.')}
        </p>
      )}

      {areasError && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-rose-200" role="alert">
          <span>{areasError}</span>
          <button type="button" onClick={() => setAreasReloadKey((current) => current + 1)} className="underline underline-offset-2">
            Retry service areas
          </button>
        </div>
      )}

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-white/10 bg-slate-950/20 p-3 text-sm text-slate-200">
        <MapPin size={16} className="mt-0.5 shrink-0 text-cyan-200" aria-hidden="true" />
        <div aria-live="polite">
          <div className="font-medium text-white">{selectedArea}</div>
          <div className="mt-1 text-xs text-slate-300">{permissionState}</div>
        </div>
      </div>
    </GlassCard>
  )
}

export default LocationSelector
