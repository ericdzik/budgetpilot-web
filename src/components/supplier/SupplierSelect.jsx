import { useCallback, useEffect, useState } from 'react'
import CustomSelect from '../ui/CustomSelect'
import SupplierFormModal from './SupplierFormModal'
import { supplierService } from '../../services/supplierService'
import useCan from '../../hooks/useCan'

/** Choisir un fournisseur enregistré, ou en créer un sans quitter la page. `onPick(supplier | null)`. */
export default function SupplierSelect({ value, current, onPick, placeholder = 'Aucun' }) {
  const can = useCan()
  const [list, setList] = useState(null) // null : indisponible (serveur ancien ou profil sans accès)
  const [creating, setCreating] = useState(false)

  const load = useCallback(() => {
    supplierService.list({ per_page: 100 }).then((r) => setList(r.data.data || [])).catch(() => setList(null))
  }, [])
  useEffect(() => { if (can('suppliers.view')) load() }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  if (list === null) return null
  // Un fournisseur archivé ou au-delà de la liste reste affiché
  const all = current && !list.some((s) => s.id === current.id) ? [current, ...list] : list

  return (
    <>
      <CustomSelect fontSize="16px" value={String(value || '')}
        onChange={(v) => onPick(all.find((s) => String(s.id) === v) || null)}
        options={[{ value: '', label: placeholder }, ...all.map((s) => ({ value: String(s.id), label: s.name }))]} />
      {can('suppliers.write') && (
        <button type="button" onClick={() => setCreating(true)}
          style={{ marginTop: 6, background: 'none', border: 'none', padding: 0, color: '#1E88E5', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
          + Nouveau fournisseur
        </button>
      )}
      <SupplierFormModal isOpen={creating} onClose={() => setCreating(false)} onSaved={(s) => { load(); onPick(s) }} />
    </>
  )
}
