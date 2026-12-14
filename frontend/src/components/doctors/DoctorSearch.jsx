import DirectorySearchPanel from '../common/DirectorySearchPanel'

function DoctorSearch({ value, onChange, onClear }) {
  return (
    <DirectorySearchPanel
      searchValue={value}
      onSearchChange={onChange}
      searchLabel="Search doctors"
      searchPlaceholder="Search doctor, specialty or hospital..."
      onClear={onClear}
    />
  )
}

export default DoctorSearch
