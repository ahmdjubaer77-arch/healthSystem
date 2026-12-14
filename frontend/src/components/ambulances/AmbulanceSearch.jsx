import { Map, MapPin, Navigation, Truck, UserRound } from 'lucide-react'
import DirectorySearchPanel from '../common/DirectorySearchPanel'

const fields = [
  { key: 'vehicleType', label: 'Vehicle type', icon: Truck },
  { key: 'division', label: 'Division', icon: Map },
  { key: 'district', label: 'District', icon: MapPin },
  { key: 'upazila', label: 'Upazila', icon: Navigation },
  { key: 'area', label: 'Service area', icon: UserRound },
]

function AmbulanceSearch({ query, onQueryChange, filters, onFilterChange }) {
  return (
    <DirectorySearchPanel
      searchValue={query}
      onSearchChange={onQueryChange}
      searchLabel="Provider or service area"
      searchPlaceholder="Search provider, vehicle type, or service area"
      filterOptions={fields}
      filters={filters}
      onFilterChange={onFilterChange}
      heading="Search providers"
      description="Narrow results by provider, vehicle, or location."
    />
  )
}

export default AmbulanceSearch
