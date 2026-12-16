import { useState } from 'react'
import EmergencyActionGrid from '../components/emergency/EmergencyActionGrid'
import EmergencyHero from '../components/emergency/EmergencyHero'
import EmergencyLocationShare from '../components/emergency/EmergencyLocationShare'
import EmergencyNotice from '../components/emergency/EmergencyNotice'
import EmergencyRequest from '../components/emergency/EmergencyRequest'
import LocationSelector from '../components/emergency/LocationSelector'

function Emergency() {
  const [selectedLocation, setSelectedLocation] = useState({
    division: '',
    district: '',
    upazila: '',
    area: '',
    approx: '',
  })

  return (
    <div className="space-y-6 py-4">
      <EmergencyHero />
      <EmergencyActionGrid />

      <div className="grid gap-4 xl:grid-cols-[1.18fr_0.82fr]">
        <LocationSelector
          selectedLocation={selectedLocation}
          onChange={setSelectedLocation}
        />
        <EmergencyLocationShare selectedLocation={selectedLocation} />
      </div>

      <EmergencyNotice />
      <EmergencyRequest selectedLocation={selectedLocation} />
    </div>
  )
}

export default Emergency
