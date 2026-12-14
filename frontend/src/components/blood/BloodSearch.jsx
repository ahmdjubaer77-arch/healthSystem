import { Map, MapPin, Navigation } from 'lucide-react'
import DirectorySearchPanel from '../common/DirectorySearchPanel'

function BloodSearch({ search, onSearchChange, location, onLocationChange, onSearch }) {
  return (
    <DirectorySearchPanel
      searchValue={search}
      onSearchChange={onSearchChange}
      searchLabel="Search donors and locations"
      searchPlaceholder="Name, division, district or upazila"
      filterOptions={[
        { key: 'division', label: 'Division', icon: Map },
        { key: 'district', label: 'District', icon: MapPin },
        { key: 'upazila', label: 'Upazila', icon: Navigation },
      ]}
      filters={location}
      onFilterChange={onLocationChange}
      onSearch={onSearch}
      actionLabel="রক্তদাতা খুঁজুন"
      heading="Find a suitable donor"
    />
  )
}

export default BloodSearch
