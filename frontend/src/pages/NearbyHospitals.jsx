import ThemedSelect from '../components/common/ThemedSelect'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import { divIcon } from 'leaflet'
import {
  Building2,
  CheckCircle2,
  Clock3,
  Crosshair,
  MapPin,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import GlassCard from '../components/common/GlassCard'
import SectionHeader from '../components/common/SectionHeader'
import { getNearbyHospitals } from '../services/api'

const distanceOptions = [5, 10, 20, 50]
const sortOptions = ['nearest', 'farthest']

const hospitalIcon = divIcon({
  className: 'hospital-marker',
  html: '<div class="h-8 w-8 rounded-full border-4 border-white bg-red-500 shadow-lg"></div>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
})

const userIcon = divIcon({
  className: 'user-marker',
  html: '<div class="h-7 w-7 rounded-full border-4 border-white bg-cyan-400 shadow-lg"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const selectedHospitalIcon = divIcon({
  className: 'hospital-marker',
  html: '<div class="h-10 w-10 rounded-full border-4 border-white bg-emerald-500 shadow-lg"></div>',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
})

function FitMap({ hospitals, userLocation, selectedHospital }) {
  const map = useMap()

  useEffect(() => {
    if (selectedHospital) {
      map.flyTo([selectedHospital.coordinates.latitude, selectedHospital.coordinates.longitude], Math.max(map.getZoom(), 14), { duration: 0.4 })
      return
    }
    const points = []
    if (userLocation) points.push([userLocation.latitude, userLocation.longitude])
    hospitals.forEach((hospital) => points.push([hospital.coordinates.latitude, hospital.coordinates.longitude]))

    if (points.length > 1) {
      map.fitBounds(points, { padding: [50, 50], maxZoom: 12 })
    } else if (userLocation) {
      map.setView([userLocation.latitude, userLocation.longitude], 11)
    }
  }, [hospitals, map, selectedHospital, userLocation])

  return null
}

function formatDistance(distanceKm) {
  if (!Number.isFinite(distanceKm)) return 'Not available'
  if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m away`
  return `${distanceKm.toFixed(1)} km away`
}

function isValidPhone(value) {
  return typeof value === 'string' && /^\+?[0-9][0-9\s()-]{6,29}$/.test(value.trim())
}

function getCallablePhone(value) {
  if (typeof value !== 'string') return ''
  return value.split(/[;,]/).map((phone) => phone.trim()).find(isValidPhone) || ''
}

function safeWebsite(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

function locationMessageForError(error) {
  if (error?.code === 1) return 'Location permission denied. Enter coordinates below to search manually.'
  if (error?.code === 2) return 'Your location is unavailable. Enter coordinates below or try again.'
  if (error?.code === 3) return 'Location request timed out. Enter coordinates below or try again.'
  return 'Could not get your location. Enter coordinates below or try again.'
}

function getEmergencyStatus(hospital) {
  if (hospital.source === 'OSM' && hospital.emergencyStatusKnown) {
    return `OSM tag: ${hospital.emergencyAvailable ? 'yes' : 'no'} (unverified)`
  }
  if (hospital.source !== 'OSM' && hospital.verificationStatus === 'VERIFIED' && hospital.emergencyStatusKnown) {
    return hospital.emergencyAvailable ? 'Available' : 'Not available'
  }
  return 'Not available'
}

function getOwnershipLabel(hospital) {
  if (!hospital.type || hospital.type === 'Unknown') return 'Not available'
  if (hospital.source === 'OSM') return `${hospital.type} (OSM tag, unverified)`
  return hospital.verificationStatus === 'VERIFIED' ? hospital.type : 'Not available'
}

function NearbyHospitals() {
  const [userLocation, setUserLocation] = useState(null)
  const [manualLatitude, setManualLatitude] = useState('')
  const [manualLongitude, setManualLongitude] = useState('')
  const [manualLocationError, setManualLocationError] = useState('')
  const [hospitals, setHospitals] = useState([])
  const [distance, setDistance] = useState(10)
  const [sort, setSort] = useState('nearest')
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  const [type, setType] = useState('')
  const [emergencyFilter, setEmergencyFilter] = useState('')
  const [locationState, setLocationState] = useState('idle')
  const [locationMessage, setLocationMessage] = useState('')
  const [error, setError] = useState('')
  const [sourceWarning, setSourceWarning] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const requestSequence = useRef(0)

  const loadHospitals = useCallback(async (location, requestedDistance, query, signal) => {
    const sequence = ++requestSequence.current
    setLocationState('loading')
    setError('')
    try {
      const result = await getNearbyHospitals({
        latitude: location.latitude,
        longitude: location.longitude,
        radius: requestedDistance,
        search: query,
      }, { signal })
      if (sequence !== requestSequence.current) return
      setHospitals(result.hospitals)
      setSelectedId(result.hospitals[0]?.id || '')
      setSourceWarning(result.sourceStatus && result.sourceStatus !== 'OK'
        ? `OpenStreetMap is temporarily unavailable (${result.sourceStatus.toLowerCase().replace('_', ' ')}). Showing cached or platform records.`
        : '')
      setLocationState('ready')
    } catch (requestError) {
      if (sequence === requestSequence.current && requestError.name !== 'AbortError') {
        setLocationState('error')
        setError(requestError.message || 'Nearby hospitals are temporarily unavailable.')
      }
    } finally {
      if (sequence === requestSequence.current && !signal?.aborted) {
        setLocationState((current) => current === 'loading' ? 'error' : current)
      }
    }
  }, [])

  const requestLocation = useCallback(() => {
    if (!window.isSecureContext && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
      setLocationState('error')
      setLocationMessage('Location access requires HTTPS in production. Enter coordinates below to search manually.')
      return
    }
    if (!navigator.geolocation) {
      setLocationState('error')
      setLocationMessage('This browser does not support geolocation. Enter coordinates below to search manually.')
      return
    }

    setLocationState('locating')
    setLocationMessage('')
    setError('')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude
        const longitude = position.coords.longitude
        if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
          setLocationState('error')
          setLocationMessage('The browser returned invalid coordinates. Enter coordinates below to search manually.')
          return
        }
        const location = { latitude, longitude }
        setUserLocation(location)
      },
      (failure) => {
        setLocationState('error')
        setLocationMessage(locationMessageForError(failure))
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    )
  }, [])

  const applyManualLocation = (event) => {
    event.preventDefault()
    const latitude = Number(manualLatitude)
    const longitude = Number(manualLongitude)
    if (!manualLatitude.trim() || !manualLongitude.trim() ||
      !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      setManualLocationError('Enter a valid latitude (-90 to 90) and longitude (-180 to 180).')
      return
    }
    setManualLocationError('')
    setLocationMessage('')
    setUserLocation({ latitude, longitude })
  }

  useEffect(() => {
    const debounceTimer = window.setTimeout(() => setDebouncedSearchTerm(searchTerm), 300)
    return () => window.clearTimeout(debounceTimer)
  }, [searchTerm])

  useEffect(() => {
    if (!userLocation) return undefined

    const controller = new AbortController()
    loadHospitals(userLocation, distance, debouncedSearchTerm, controller.signal)
    return () => controller.abort()
  }, [debouncedSearchTerm, distance, loadHospitals, reloadKey, userLocation])

  const visibleHospitals = useMemo(() => {
    let filtered = type ? hospitals.filter((hospital) => hospital.type === type) : hospitals
    if (emergencyFilter === 'available') {
      filtered = filtered.filter((hospital) => hospital.emergencyStatusKnown && hospital.emergencyAvailable)
    } else if (emergencyFilter === 'not_available') {
      filtered = filtered.filter((hospital) => hospital.emergencyStatusKnown && !hospital.emergencyAvailable)
    }
    return sort === 'farthest' ? [...filtered].reverse() : filtered
  }, [emergencyFilter, hospitals, sort, type])

  const selectedHospital = visibleHospitals.find((hospital) => hospital.id === selectedId) || null

  const handleDistanceChange = (nextDistance) => {
    setDistance(nextDistance)
  }

  return (
    <div className="space-y-6 py-4">
      <SectionHeader
        kicker="Nearby healthcare"
        title="Find Hospitals Near Me"
        subtitle="Discover nearby hospitals and clinics using OpenStreetMap community data and verified platform listings."
      />

      <GlassCard className="p-4 sm:p-5 lg:p-6">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
          <button
            type="button"
            onClick={requestLocation}
            disabled={locationState === 'locating' || locationState === 'loading'}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-5 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Crosshair size={16} /> Find Hospitals Near Me
          </button>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/20 px-4 py-2 text-xs text-slate-300">
            <Clock3 size={14} /> Location is used only for this search
          </div>
        </div>

        <form onSubmit={applyManualLocation} className="mt-4 grid gap-3 rounded-2xl border border-white/10 bg-slate-950/20 p-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <label className="text-xs text-slate-300">
            Manual latitude
            <input aria-label="Manual latitude" value={manualLatitude} onChange={(event) => setManualLatitude(event.target.value)} inputMode="decimal" placeholder="23.8103" className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-300/40" />
          </label>
          <label className="text-xs text-slate-300">
            Manual longitude
            <input aria-label="Manual longitude" value={manualLongitude} onChange={(event) => setManualLongitude(event.target.value)} inputMode="decimal" placeholder="90.4125" className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-300/40" />
          </label>
          <button type="submit" className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-100">Search this location</button>
          {manualLocationError && <p className="text-xs text-rose-100 md:col-span-3" role="alert">{manualLocationError}</p>}
        </form>

        <div className="mt-5 grid gap-3 lg:grid-cols-[1.2fr_0.7fr_0.7fr_0.7fr]">
          <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/20 px-4 py-3 text-slate-200">
            <Search size={17} className="text-cyan-200" />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search hospital or clinic name..."
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-400"
            />
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/20 px-4 py-3 text-slate-200">
            <SlidersHorizontal size={16} className="text-cyan-200" />
            <ThemedSelect value={type} onChange={(event) => setType(event.target.value)} className="w-full bg-transparent text-sm text-white outline-none">
              <option value="" className="bg-slate-900">All types</option>
              <option value="Government" className="bg-slate-900">Government</option>
              <option value="Private" className="bg-slate-900">Private</option>
            </ThemedSelect>
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/20 px-4 py-3 text-slate-200">
            <MapPin size={16} className="text-cyan-200" />
            <ThemedSelect value={sort} onChange={(event) => setSort(event.target.value)} className="w-full bg-transparent text-sm text-white outline-none">
              {sortOptions.map((option) => (
                <option key={option} value={option} className="bg-slate-900">{option === 'nearest' ? 'Nearest' : 'Farthest'}</option>
              ))}
            </ThemedSelect>
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/20 px-4 py-3 text-slate-200">
            <Building2 size={16} className="text-cyan-200" />
            <ThemedSelect value={emergencyFilter} onChange={(event) => setEmergencyFilter(event.target.value)} className="w-full bg-transparent text-sm text-white outline-none">
              <option value="" className="bg-slate-900">Emergency: Any</option>
              <option value="available" className="bg-slate-900">Reported available</option>
              <option value="not_available" className="bg-slate-900">Reported unavailable</option>
            </ThemedSelect>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">Distance</span>
          {distanceOptions.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => handleDistanceChange(option)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${distance === option ? 'border-cyan-300/40 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'}`}
            >
              Within {option} km
            </button>
          ))}
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} disabled={!userLocation || locationState === 'loading'} className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40">
            <Clock3 size={13} /> Refresh
          </button>
        </div>
      </GlassCard>

      {locationMessage && (
        <GlassCard className="p-5 text-sm leading-6 text-amber-100" role="status">{locationMessage}</GlassCard>
      )}

      {sourceWarning && <GlassCard className="p-4 text-sm text-amber-100" role="status">{sourceWarning}</GlassCard>}
      {error && (
        <GlassCard className="p-5 text-sm text-rose-100" role="alert">
          {error}
        <button type="button" onClick={() => userLocation && setReloadKey((key) => key + 1)} className="mt-3 rounded-full border border-rose-300/30 px-4 py-2 text-xs font-semibold text-rose-100">Retry search</button>
        </GlassCard>
      )}

      {locationState === 'locating' && (
        <GlassCard className="p-8 text-center text-slate-200">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-cyan-300/20 border-t-cyan-300" />
          <p className="mt-4 font-medium">Finding your location...</p>
        </GlassCard>
      )}

      {locationState === 'loading' && (
        <GlassCard className="p-8 text-center text-slate-200">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-cyan-300/20 border-t-cyan-300" />
          <p className="mt-4 font-medium">Finding nearby hospitals...</p>
        </GlassCard>
      )}

      {locationState === 'ready' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
          <GlassCard className="overflow-hidden p-2">
            <div className="relative h-[430px] min-h-[430px] overflow-hidden rounded-[24px] bg-slate-900 sm:h-[520px]">
              <MapContainer center={[userLocation?.latitude ?? 23.685, userLocation?.longitude ?? 90.36]} zoom={11} scrollWheelZoom className="h-full w-full">
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {userLocation && <Marker position={[userLocation.latitude, userLocation.longitude]} icon={userIcon} />}
                {visibleHospitals.map((hospital) => (
                  <Marker key={hospital.id} position={[hospital.coordinates.latitude, hospital.coordinates.longitude]} icon={hospital.id === selectedId ? selectedHospitalIcon : hospitalIcon} eventHandlers={{ click: () => setSelectedId(hospital.id) }}>
                    <Popup>
                      <div className="min-w-56 rounded-2xl bg-slate-950 p-4 text-slate-100">
                        <h3 className="font-semibold text-white">{hospital.name}</h3>
                        <p className="mt-1 text-xs text-slate-300">{formatDistance(hospital.distanceKm)}</p>
                        <p className="mt-3 text-xs text-slate-300">{hospital.address || 'Address not available'}</p>
                        <p className="mt-2 text-xs text-emerald-300">Emergency: {getEmergencyStatus(hospital)}</p>
                      </div>
                    </Popup>
                  </Marker>
                ))}
                <FitMap hospitals={visibleHospitals} userLocation={userLocation} selectedHospital={selectedHospital} />
              </MapContainer>
            </div>
          </GlassCard>

          <div className="max-h-[650px] space-y-3 overflow-y-auto pr-1">
            <div className="flex items-center justify-between px-1">
              <p className="text-sm text-slate-300">{visibleHospitals.length} result{visibleHospitals.length === 1 ? '' : 's'}</p>
              <p className="text-xs text-slate-400">Nearest first unless sorted otherwise</p>
            </div>
            {visibleHospitals.length === 0 ? (
              <GlassCard className="p-6 text-center">
                <Building2 className="mx-auto text-slate-400" size={28} />
                <h3 className="mt-3 font-semibold text-white">No nearby hospitals or clinics found.</h3>
                <p className="mt-2 text-sm text-slate-300">Try a larger radius, another search term or refresh.</p>
                <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="mt-4 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-100">Refresh</button>
              </GlassCard>
            ) : visibleHospitals.map((hospital) => (
              <div key={hospital.id} role="button" tabIndex={0} aria-pressed={hospital.id === selectedId} onClick={() => setSelectedId(hospital.id)} onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') setSelectedId(hospital.id)
              }} className={`rounded-[28px] ${hospital.id === selectedId ? 'ring-2 ring-emerald-300/60' : ''}`}>
              <GlassCard className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{hospital.name}</h3>
                    {hospital.nameBn && <p lang="bn" className="mt-1 text-sm text-slate-300">{hospital.nameBn}</p>}
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-emerald-200">
                      {hospital.source === 'OSM' ? <Building2 size={13} /> : <ShieldCheck size={13} />}
                      {hospital.source === 'OSM' ? 'OpenStreetMap community-mapped • Unverified' : hospital.verificationStatus === 'VERIFIED' ? 'Verified platform hospital' : 'Platform listing • Unverified'}
                    </div>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase text-slate-200">{getOwnershipLabel(hospital)}</span>
                </div>
                <p className="mt-3 flex items-start gap-2 text-sm leading-5 text-slate-300"><MapPin size={14} className="mt-0.5 shrink-0 text-cyan-200" />{hospital.address || 'Address not available'}</p>
                <p className="mt-2 text-xs text-slate-400">Facility type: {hospital.facilityCategory || 'Not available'}</p>
                <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-slate-950/20 p-3 text-sm">
                  <span className="text-slate-300">Distance</span>
                  <span className="font-semibold text-cyan-100">{formatDistance(hospital.distanceKm)}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-200">Emergency <span className="mt-1 block font-semibold text-emerald-300">
                    {getEmergencyStatus(hospital)}
                  </span></div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-200">Opening hours <span className="mt-1 block font-semibold text-slate-100">{hospital.openingHours || 'Not available'}</span></div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-200">Services <span className="mt-1 block font-semibold text-slate-100">{hospital.services?.length ? hospital.services.join(', ') : 'Not available'}</span></div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-200">Phone <span className="mt-1 block font-semibold text-slate-100">{isValidPhone(hospital.phone) ? hospital.phone : 'Not available'}</span></div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-200">Website <span className="mt-1 block font-semibold text-slate-100">{safeWebsite(hospital.website) ? 'Available' : 'Not available'}</span></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
                  {getCallablePhone(hospital.phone) && <a href={`tel:${getCallablePhone(hospital.phone)}`} className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-2 text-xs font-medium text-cyan-100"><Phone size={13} /> Call Now</a>}
                  {safeWebsite(hospital.website) && <a href={safeWebsite(hospital.website)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-100">Website</a>}
                  <a href={`https://www.openstreetmap.org/?mlat=${hospital.coordinates.latitude}&mlon=${hospital.coordinates.longitude}#map=16/${hospital.coordinates.latitude}/${hospital.coordinates.longitude}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-100"><Navigation size={13} /> Get Directions</a>
                  <a href={`/hospitals/nearby/${hospital.id}?lat=${userLocation.latitude}&lng=${userLocation.longitude}`} className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-100"><CheckCircle2 size={13} /> View Details</a>
                </div>
                {hospital.sourceTags && Object.keys(hospital.sourceTags).length > 0 && (
                  <details className="mt-3 text-xs text-slate-400">
                    <summary className="cursor-pointer">Other available OSM tags</summary>
                    <pre className="mt-2 overflow-auto whitespace-pre-wrap">{JSON.stringify(hospital.sourceTags, null, 2)}</pre>
                  </details>
                )}
              </GlassCard>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default NearbyHospitals
