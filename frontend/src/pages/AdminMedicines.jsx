import ThemedSelect from '../components/common/ThemedSelect'
import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Minus, Move, Pencil, Pill, Plus, RotateCcw, Search, Trash2, Upload, X, ZoomIn } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useAdminPermissions } from '../context/AdminPermissionContext'
import { getMedicineImageStyle } from '../utils/medicine-image'
import {
  createAdminMedicine,
  deleteAdminMedicine,
  getAdminMedicines,
  updateAdminMedicine,
  uploadAdminMedicineImage,
} from '../services/api'
import AdminPageContainer from '../components/admin/AdminPageContainer'
import AdminPageHeader from '../components/admin/AdminPageHeader'
import GlassCard from '../components/common/GlassCard'
import LoadingState from '../components/common/LoadingState'
import ErrorState from '../components/common/ErrorState'
import EmptyState from '../components/common/EmptyState'
import ConfirmModal from '../components/common/ConfirmModal'
import Button from '../components/common/Button'

const PAGE_SIZE = 20
const MEDICINE_PREVIEW_PLACEHOLDER = '/napa-medicine-preview.png'
const EMPTY_FORM = {
  name: '',
  genericName: '',
  brand: '',
  manufacturer: '',
  category: '',
  strength: '',
  dosageForm: '',
  description: '',
  imageUrl: '',
  imageZoom: 1,
  imagePositionX: 0,
  imagePositionY: 0,
  aroggaProductUrl: '',
  externalProductId: '',
  displayedPrice: '',
  originalPrice: '',
  availabilityStatus: 'UNKNOWN',
  prescriptionRequired: false,
  dataSource: 'ADMIN_MANAGED',
  dataVerifiedAt: '',
  isActive: true,
}

function toInputDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 16)
}

function formatDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(date)
}

function MedicineForm({ form, onChange, onSubmit, onClose, saving, editingId, imageFile, onImageChange }) {
  const fileInputRef = useRef(null)
  const editorRef = useRef(null)
  const dragRef = useRef(null)
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(form.imageUrl || MEDICINE_PREVIEW_PLACEHOLDER)
      return undefined
    }
    const objectUrl = URL.createObjectURL(imageFile)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [form.imageUrl, imageFile])

  const updateFit = (field, value) => {
    onChange({ target: { name: field, value } })
  }

  const startDrag = (event) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      positionX: Number(form.imagePositionX) || 0,
      positionY: Number(form.imagePositionY) || 0,
    }
  }

  const moveDrag = (event) => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return
    const rect = editorRef.current?.getBoundingClientRect()
    if (!rect) return
    const deltaX = ((event.clientX - dragRef.current.x) / rect.width) * 100
    const deltaY = ((event.clientY - dragRef.current.y) / rect.height) * 100
    updateFit('imagePositionX', Math.max(-50, Math.min(50, dragRef.current.positionX + deltaX)))
    updateFit('imagePositionY', Math.max(-50, Math.min(50, dragRef.current.positionY + deltaY)))
  }

  const stopDrag = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
  }

  const resetFit = () => {
    updateFit('imageZoom', 1)
    updateFit('imagePositionX', 0)
    updateFit('imagePositionY', 0)
  }

  const imageStyle = getMedicineImageStyle(form)

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-slate-950/75 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <GlassCard className="my-auto max-h-[92vh] w-full max-w-4xl overflow-y-auto p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-cyan-300/70">Medicine catalogue</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">{editingId ? 'Edit medicine' : 'Add medicine'}</h2>
            <p className="mt-2 text-sm text-slate-400">Only enter authorized product information. Do not add invented prices or stock claims.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close medicine form" className="rounded-full border border-white/10 p-2 text-slate-300 hover:bg-white/5"><X size={18} /></button>
        </div>

        <form onSubmit={onSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Medicine name *</span><input required maxLength={160} value={form.name} onChange={onChange} name="name" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Generic name</span><input maxLength={160} value={form.genericName} onChange={onChange} name="genericName" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Brand</span><input maxLength={160} value={form.brand} onChange={onChange} name="brand" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Manufacturer</span><input maxLength={160} value={form.manufacturer} onChange={onChange} name="manufacturer" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Category *</span><input required maxLength={120} value={form.category} onChange={onChange} name="category" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Strength</span><input maxLength={80} value={form.strength} onChange={onChange} name="strength" placeholder="e.g. 500 mg" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Dosage form</span><input maxLength={80} value={form.dosageForm} onChange={onChange} name="dosageForm" placeholder="Tablet, capsule..." className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">External product ID</span><input maxLength={160} value={form.externalProductId} onChange={onChange} name="externalProductId" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>

          <label className="sm:col-span-2 text-sm text-slate-200"><span className="mb-1.5 block">Description</span><textarea maxLength={4000} rows={4} value={form.description} onChange={onChange} name="description" className="w-full rounded-xl border border-white/10 bg-slate-950/30 p-3 text-sm text-white outline-none" /></label>

          <label className="sm:col-span-2 text-sm text-slate-200">
            <span className="mb-1.5 block">Arogga product URL</span>
            <input maxLength={500} value={form.aroggaProductUrl} onChange={onChange} name="aroggaProductUrl" placeholder="https://www.arogga.com/product/..." className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" />
            <span className="mt-1.5 block text-xs text-slate-500">Only an HTTPS Arogga product page is accepted. No affiliate parameters are added.</span>
          </label>

          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Displayed price (BDT)</span><input min="0" step="0.01" type="number" value={form.displayedPrice} onChange={onChange} name="displayedPrice" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Original price (BDT)</span><input min="0" step="0.01" type="number" value={form.originalPrice} onChange={onChange} name="originalPrice" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Availability status</span><ThemedSelect value={form.availabilityStatus} onChange={onChange} name="availabilityStatus" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none"><option value="UNKNOWN">Unknown / not verified</option><option value="AVAILABLE">Available</option><option value="UNAVAILABLE">Unavailable</option></ThemedSelect></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Data verified at</span><input type="datetime-local" value={form.dataVerifiedAt} onChange={onChange} name="dataVerifiedAt" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" /><span className="mt-1.5 block text-xs text-slate-500">Required when price or availability is set.</span></label>

          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Data source</span><ThemedSelect value={form.dataSource} onChange={onChange} name="dataSource" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none"><option value="ADMIN_MANAGED">Admin managed</option></ThemedSelect></label>
          <label className="text-sm text-slate-200"><span className="mb-1.5 block">Product state</span><ThemedSelect value={form.isActive ? 'true' : 'false'} onChange={(event) => onChange({ target: { name: 'isActive', value: event.target.value === 'true' } })} className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none"><option value="true">Active</option><option value="false">Inactive</option></ThemedSelect></label>

          <label className="flex items-center gap-3 text-sm text-slate-200"><input type="checkbox" checked={form.prescriptionRequired} onChange={(event) => onChange({ target: { name: 'prescriptionRequired', value: event.target.checked } })} className="h-4 w-4" />Prescription required</label>

          <div className="sm:col-span-2 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-white"><ImagePlus size={16} />Authorized product image</div>
            <p className="mt-2 text-xs leading-5 text-slate-400">Upload only an authorized JPG, PNG or WEBP image (5 MB maximum). You may also enter an authorized HTTPS image URL.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => onImageChange(event.target.files?.[0] || null)} className="hidden" />
              <Button type="button" variant="secondary" icon={false} onClick={() => fileInputRef.current?.click()}><Upload size={15} />{imageFile ? imageFile.name : 'Upload image'}</Button>
              <input maxLength={1000} value={form.imageUrl} onChange={onChange} name="imageUrl" placeholder="Authorized HTTPS image URL" className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/30 px-3 text-sm text-white outline-none" />
            </div>

            {previewUrl && (
              <div className="medicine-image-editor">
                <div
                  ref={editorRef}
                  className="medicine-image-editor-preview medicine-cover-viewport"
                  onPointerDown={startDrag}
                  onPointerMove={moveDrag}
                  onPointerUp={stopDrag}
                  onPointerCancel={stopDrag}
                >
                  <img src={previewUrl} alt="Medicine image fit preview" draggable="false" style={imageStyle} />
                  <span><Move size={14} /> Drag to reposition</span>
                </div>
                <div className="medicine-image-editor-controls">
                  <button type="button" onClick={() => updateFit('imageZoom', Math.max(1, Number(form.imageZoom) - 0.1))} aria-label="Zoom out"><Minus size={15} /></button>
                  <label>
                    <ZoomIn size={15} />
                    <input type="range" min="1" max="3" step="0.05" value={form.imageZoom} onChange={(event) => updateFit('imageZoom', Number(event.target.value))} />
                    <span>{Math.round(Number(form.imageZoom) * 100)}%</span>
                  </label>
                  <button type="button" onClick={() => updateFit('imageZoom', Math.min(3, Number(form.imageZoom) + 0.1))} aria-label="Zoom in"><Plus size={15} /></button>
                  <button type="button" onClick={resetFit} aria-label="Reset image position"><RotateCcw size={15} /></button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" icon={false} onClick={onClose}>Cancel</Button>
            <Button type="submit" icon={false} disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add medicine'}</Button>
          </div>
        </form>
      </GlassCard>
    </div>
  )
}

function AdminMedicines() {
  const { accessToken } = useAuth()
  const { hasPermission } = useAdminPermissions()
  const canUpdate = hasPermission('medicines.update')
  const [records, setRecords] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, pages: 1 })
  const [filters, setFilters] = useState({ search: '', category: '', brand: '', manufacturer: '', isActive: '' })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [imageFile, setImageFile] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const load = async (nextPage = page, activeFilters = filters) => {
    setLoading(true)
    setError('')
    try {
      const { search, ...filterQuery } = activeFilters
      const result = await getAdminMedicines(accessToken, {
        ...filterQuery,
        q: search,
        page: nextPage,
        limit: PAGE_SIZE,
      })
      setRecords(result.medicines)
      setPagination(result.pagination)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(1) }, [])

  const updateFilter = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
  const applyFilters = () => { setPage(1); load(1) }
  const clearFilters = () => {
    const cleared = { search: '', category: '', brand: '', manufacturer: '', isActive: '' }
    setFilters(cleared)
    setPage(1)
    load(1, cleared)
  }

  const openCreate = () => {
    setEditingId('')
    setForm(EMPTY_FORM)
    setImageFile(null)
    setFormOpen(true)
  }

  const openEdit = (record) => {
    setEditingId(record.id)
    setForm({
      name: record.name || '',
      genericName: record.genericName || '',
      brand: record.brand || '',
      manufacturer: record.manufacturer || '',
      category: record.category || '',
      strength: record.strength || '',
      dosageForm: record.dosageForm || '',
      description: record.description || '',
      imageUrl: record.imageUrl || '',
      imageZoom: record.imageZoom ?? 1,
      imagePositionX: record.imagePositionX ?? 0,
      imagePositionY: record.imagePositionY ?? 0,
      aroggaProductUrl: record.aroggaProductUrl || '',
      externalProductId: record.externalProductId || '',
      displayedPrice: record.displayedPrice ?? '',
      originalPrice: record.originalPrice ?? '',
      availabilityStatus: record.availabilityStatus || 'UNKNOWN',
      prescriptionRequired: Boolean(record.prescriptionRequired),
      dataSource: record.dataSource || 'ADMIN_MANAGED',
      dataVerifiedAt: toInputDate(record.dataVerifiedAt),
      isActive: Boolean(record.isActive),
    })
    setImageFile(null)
    setFormOpen(true)
  }

  const handleFormChange = (event) => {
    const { name, value, type, checked } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  const submitForm = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = {
        ...form,
        displayedPrice: form.displayedPrice === '' ? null : Number(form.displayedPrice),
        originalPrice: form.originalPrice === '' ? null : Number(form.originalPrice),
        dataVerifiedAt: form.dataVerifiedAt ? new Date(form.dataVerifiedAt).toISOString() : null,
      }
      let saved = editingId
        ? await updateAdminMedicine(accessToken, editingId, payload)
        : await createAdminMedicine(accessToken, payload)
      if (imageFile) saved = await uploadAdminMedicineImage(accessToken, saved.id, imageFile)
      setFormOpen(false)
      setEditingId('')
      setImageFile(null)
      await load(pagination.page)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!deleteTarget) return
    setSaving(true)
    setError('')
    try {
      await deleteAdminMedicine(accessToken, deleteTarget.id)
      setDeleteTarget(null)
      await load(pagination.page)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminPageContainer>
      <AdminPageHeader
        eyebrow="Medicine catalogue"
        title="Medicine catalogue management"
        description="Manage authorized medicine information and Arogga product redirects. Prices and availability require a verification date."
        action={canUpdate ? { label: 'Add medicine', icon: Plus, onClick: openCreate } : undefined}
      />

      <GlassCard className="mt-6 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-200"><Search size={16} /> Catalogue filters</div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="relative xl:col-span-2"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input name="search" value={filters.search} onChange={updateFilter} onKeyDown={(event) => event.key === 'Enter' && applyFilters()} placeholder="Search medicine, generic, brand" className="h-11 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white outline-none" /></label>
          <input name="category" value={filters.category} onChange={updateFilter} placeholder="Category" className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white outline-none" />
          <input name="brand" value={filters.brand} onChange={updateFilter} placeholder="Brand" className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white outline-none" />
          <input name="manufacturer" value={filters.manufacturer} onChange={updateFilter} placeholder="Manufacturer" className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white outline-none" />
          <ThemedSelect name="isActive" value={filters.isActive} onChange={updateFilter} className="h-11 rounded-xl border border-white/10 bg-slate-900/80 px-3 text-sm text-white outline-none"><option value="">All states</option><option value="true">Active</option><option value="false">Inactive</option></ThemedSelect>
          <div className="flex gap-2 md:col-span-2 xl:col-span-5"><Button onClick={applyFilters}><Search size={15} /> Apply filters</Button><Button variant="secondary" icon={false} onClick={clearFilters}>Clear</Button></div>
        </div>
      </GlassCard>

      {error && <div className="mt-6"><ErrorState message={error} onRetry={() => load(pagination.page)} /></div>}
      {loading && <LoadingState label="Loading medicine catalogue" className="mt-6" />}
      {!loading && !error && records.length === 0 && <div className="mt-6"><EmptyState icon={Pill} title="No medicines found" description="No catalogue products match these filters." /></div>}
      {!loading && !error && records.length > 0 && (
        <GlassCard className="mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.025] text-xs uppercase tracking-widest text-slate-500"><tr><th className="px-5 py-4">Medicine</th><th className="px-5 py-4">Brand / manufacturer</th><th className="px-5 py-4">Price</th><th className="px-5 py-4">Availability</th><th className="px-5 py-4">Arogga URL</th><th className="px-5 py-4">State</th>{canUpdate && <th className="px-5 py-4">Actions</th>}</tr></thead>
              <tbody>{records.map((record) => <tr key={record.id} className="border-b border-white/[0.06] last:border-0 hover:bg-white/[0.025]"><td className="px-5 py-4"><span className="font-medium text-white">{record.name}</span><span className="mt-1 block text-xs text-slate-500">{record.genericName || record.category}</span></td><td className="px-5 py-4 text-slate-400">{record.brand || '-'} · {record.manufacturer || '-'}</td><td className="px-5 py-4 text-slate-300">{record.displayedPrice !== null ? `৳${record.displayedPrice}` : 'Not verified'}</td><td className="px-5 py-4 text-slate-300">{record.availabilityStatus}</td><td className="px-5 py-4 text-slate-400">{record.aroggaProductUrl ? 'Saved' : 'Missing'}</td><td className="px-5 py-4 text-slate-300">{record.isActive ? 'Active' : 'Inactive'}</td>{canUpdate && <td className="px-5 py-4"><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => openEdit(record)} aria-label={`Edit ${record.name}`}><Pencil size={14} /></Button><Button size="sm" variant="emergency" onClick={() => setDeleteTarget(record)} aria-label={`Delete ${record.name}`}><Trash2 size={14} /></Button></div></td>}</tr>)}</tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-white/10 px-5 py-4"><p className="text-xs text-slate-500">{pagination.total} products</p><div className="flex items-center gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => { const next = page - 1; setPage(next); load(next) }} className="rounded-full border border-white/10 px-3 py-2 text-sm disabled:opacity-40">Previous</button><span className="text-xs text-slate-400">Page {page} of {pagination.pages}</span><button type="button" disabled={page >= pagination.pages || loading} onClick={() => { const next = page + 1; setPage(next); load(next) }} className="rounded-full border border-white/10 px-3 py-2 text-sm disabled:opacity-40">Next</button></div></div>
        </GlassCard>
      )}

      {formOpen && <MedicineForm form={form} onChange={handleFormChange} onSubmit={submitForm} onClose={() => setFormOpen(false)} saving={saving} editingId={editingId} imageFile={imageFile} onImageChange={setImageFile} />}
      <ConfirmModal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={remove} title="Delete medicine catalogue product?" description={`Delete ${deleteTarget?.name || 'this medicine'}? This action is audited.`} confirmText="Delete medicine" />
    </AdminPageContainer>
  )
}

export default AdminMedicines
