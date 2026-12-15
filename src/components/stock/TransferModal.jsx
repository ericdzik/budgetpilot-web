import { useState } from 'react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import Chip from './Chip'
import { productService, parseNumber, fmtQty, apiError, unitFor } from '../../services/productService'

const PRIMARY = '#1E88E5'
const field = { width: '100%', padding: '11px 14px', borderRadius: 12, border: '1px solid #e0e0e0', background: '#fff', fontSize: 17, color: '#000', outline: 'none', boxSizing: 'border-box' }
const label = { display: 'block', fontSize: 15, color: '#000', margin: '14px 0 6px' }

/** Transfert d'un produit d'un dépôt à un autre : le stock total ne change pas. */
export default function TransferModal({ product, onClose, onSaved }) {
  const locations = product.locations || []
  const [from, setFrom] = useState(() => (locations.find((l) => Number(l.quantity) > 0) || locations[0])?.location_id)
  const [to, setTo] = useState(() => locations.find((l) => l.location_id !== (locations.find((x) => Number(x.quantity) > 0) || locations[0])?.location_id)?.location_id)
  const [quantity, setQuantity] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const origin = locations.find((l) => l.location_id === from)
  const value = parseNumber(quantity)

  const pickFrom = (id) => { setFrom(id); if (id === to) setTo(locations.find((l) => l.location_id !== id)?.location_id); setError('') }
  const pickTo = (id) => { setTo(id); if (id === from) setFrom(locations.find((l) => l.location_id !== id)?.location_id); setError('') }

  const submit = async (e) => {
    e.preventDefault()
    if (value === null || value <= 0) { setError('Indiquez une quantité supérieure à zéro.'); return }
    if (value > Number(origin?.quantity ?? 0)) { setError(`Il ne reste que ${fmtQty(origin?.quantity ?? 0)} ${unitFor(origin?.quantity ?? 0, product.unit)} dans « ${origin?.name} ».`); return }
    setSaving(true); setError('')
    try {
      const res = await productService.transfer({ product_id: product.id, from_location_id: from, to_location_id: to, quantity: value, note: note.trim() || undefined })
      toast.success('Transfert enregistré')
      onSaved(res.data.product)
      onClose()
    } catch (err) { setError(apiError(err)); setSaving(false) }
  }

  return (
    <Modal isOpen onClose={onClose} title="Transférer du stock" size="md">
      <form onSubmit={submit}>
        <p style={{ margin: 0, fontSize: 15, color: '#555' }}>{product.name} · en stock : {fmtQty(product.stock_quantity)} {unitFor(product.stock_quantity, product.unit)}</p>

        <span style={label}>De</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {locations.map((l) => <Chip key={l.location_id} selected={from === l.location_id} onClick={() => pickFrom(l.location_id)}>{l.name} · {fmtQty(l.quantity)}</Chip>)}
        </div>

        <span style={label}>Vers</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {locations.map((l) => <Chip key={l.location_id} selected={to === l.location_id} onClick={() => pickTo(l.location_id)}>{l.name} · {fmtQty(l.quantity)}</Chip>)}
        </div>

        <label style={label} htmlFor="transfer-quantity">Quantité ({product.unit})</label>
        <input id="transfer-quantity" style={{ ...field, fontSize: 19, fontWeight: 600 }} inputMode="decimal" autoFocus placeholder="0"
          value={quantity} onChange={(e) => { setQuantity(e.target.value); setError('') }} />

        <label style={label} htmlFor="transfer-note">Note (facultatif)</label>
        <input id="transfer-note" style={field} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Rayon à remplir" />

        {error && <p role="alert" style={{ margin: '12px 0 0', fontSize: 15, color: '#E53935' }}>{error}</p>}

        <button type="submit" disabled={saving}
          style={{ width: '100%', marginTop: 18, padding: 14, background: PRIMARY, color: '#fff', border: 'none', borderRadius: 25, fontSize: 17, fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
          {saving ? 'Transfert…' : 'Transférer'}
        </button>
      </form>
    </Modal>
  )
}
