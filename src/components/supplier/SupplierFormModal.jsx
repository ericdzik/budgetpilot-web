import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import CustomSelect from '../ui/CustomSelect'
import PhoneInputField from '../ui/PhoneInputField'
import { supplierService } from '../../services/supplierService'
import { apiError } from '../../services/productService'

const PRIMARY = '#1E88E5'
const field = { width: '100%', padding: '11px 14px', borderRadius: 12, border: '1px solid #e0e0e0', background: '#fff', fontSize: 16, color: '#000', outline: 'none', boxSizing: 'border-box' }
const label = { display: 'block', fontSize: 15, color: '#000', margin: '12px 0 6px' }
const EMPTY = { name: '', phone: '', email: '', address: '', registration: '', sector: '' }
const values = (s) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, s?.[k] || '']))

/** Création et modification d'un fournisseur. `onSaved` reçoit la fiche enregistrée. */
export default function SupplierFormModal({ isOpen, onClose, onSaved, supplier }) {
  const [form, setForm] = useState(EMPTY)
  const [duplicates, setDuplicates] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const editing = !!supplier

  useEffect(() => {
    if (!isOpen) return
    setForm(values(supplier)); setDuplicates([]); setSuggestions([]); setError(''); setSaving(false)
    if (!supplier) supplierService.suggestions().then((r) => setSuggestions(r.data.suggestions || [])).catch(() => {})
  }, [isOpen, supplier])

  // Doublon signalé pendant la saisie, sans bloquer
  useEffect(() => {
    if (!isOpen || (!form.name.trim() && !form.phone)) { setDuplicates([]); return }
    const t = setTimeout(() => {
      supplierService.duplicates({ name: form.name.trim(), phone: form.phone, ignore: supplier?.id })
        .then((r) => setDuplicates(r.data.duplicates || [])).catch(() => {})
    }, 400)
    return () => clearTimeout(t)
  }, [isOpen, form.name, form.phone, supplier])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Le nom est obligatoire.'); return }
    setSaving(true); setError('')
    const data = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, String(v).trim() || null]))
    try {
      const res = editing ? await supplierService.update(supplier.id, data) : await supplierService.create(data)
      toast.success(editing ? 'Fournisseur modifié' : 'Fournisseur créé')
      onSaved?.(res.data.supplier)
      onClose()
    } catch (err) { setError(apiError(err)); setSaving(false) }
  }

  const input = (key, text, props = {}) => (
    <>
      <label style={label} htmlFor={`supplier-${key}`}>{text}</label>
      <input id={`supplier-${key}`} style={field} value={form[key]} onChange={set(key)} placeholder="Facultatif" maxLength={255} {...props} />
    </>
  )

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={editing ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}>
      <form
        // La fenêtre peut s'ouvrir au-dessus d'un autre formulaire : l'envoi ne doit pas remonter jusqu'à lui
        onSubmit={(e) => { e.stopPropagation(); submit(e) }} noValidate>
        {suggestions.length > 0 && (
          <CustomSelect fontSize="16px" value=""
            onChange={(i) => i !== '' && setForm(values(suggestions[Number(i)]))}
            options={[{ value: '', label: 'Reprendre un fournisseur de mes dépenses' }, ...suggestions.map((s, i) => ({ value: String(i), label: s.name }))]} />
        )}
        {input('name', 'Nom ou raison sociale *', { placeholder: 'Nom', autoFocus: true })}
        <div style={{ marginTop: 12 }} />
        <PhoneInputField value={form.phone} onChange={(phone) => setForm((f) => ({ ...f, phone }))} />
        {duplicates.slice(0, 2).map((d) => (
          <p key={d.id} style={{ margin: '8px 0 0', padding: '8px 10px', borderRadius: 8, background: '#FFF3E0', color: '#E65100', fontSize: 14 }}>
            {d.field === 'name' ? 'Ce nom' : 'Ce numéro'} appartient déjà à « {d.name} ».
          </p>
        ))}
        {input('email', 'E-mail', { type: 'email' })}
        {input('address', 'Adresse', { maxLength: 500 })}
        {input('registration', "N° d'immatriculation", { maxLength: 100 })}
        {input('sector', 'Secteur', { maxLength: 100 })}
        {error && <p role="alert" style={{ margin: '12px 0 0', fontSize: 15, color: '#E53935' }}>{error}</p>}
        <button type="submit" disabled={saving}
          style={{ width: '100%', marginTop: 18, padding: 14, background: PRIMARY, color: '#fff', border: 'none', borderRadius: 25, fontSize: 17, fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </form>
    </Modal>
  )
}
