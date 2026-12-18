import useCan from '../../hooks/useCan'
import { useState } from 'react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import Chip from './Chip'
import { productService, STOCK_REASONS, parseNumber, fmtQty, apiError, unitFor } from '../../services/productService'

const PRIMARY = '#1E88E5'
const field = { width: '100%', padding: '11px 14px', borderRadius: 12, border: '1px solid #e0e0e0', background: '#fff', fontSize: 17, color: '#000', outline: 'none', boxSizing: 'border-box' }
const label = { display: 'block', fontSize: 15, color: '#000', margin: '14px 0 6px' }
const hint = { margin: '6px 0 0', fontSize: 14, color: '#777' }

const TITLES = { in: 'Entrée de stock', out: 'Sortie de stock', adjustment: 'Ajuster le stock' }

/**
 * Enregistrement d'un mouvement de stock. `type` : 'in', 'out' ou 'adjustment' (inventaire).
 * La fenêtre n'est montée que le temps d'une saisie : les champs repartent toujours de zéro.
 */
export default function MovementModal({ type, product, onClose, onSaved }) {
  const seeCost = useCan()('stock.see_cost')
  const [quantity, setQuantity] = useState('')
  const [cost, setCost] = useState(() => (type === 'in' && Number(product.purchase_price) > 0 ? String(Number(product.purchase_price)) : ''))
  const [note, setNote] = useState('')
  const [reason, setReason] = useState(type === 'in' ? 'purchase' : 'sale') // les cas les plus courants
  const locations = product.locations || []
  const several = locations.length > 1
  // Une sortie part d'un dépôt qui en contient ; une entrée arrive par défaut au dépôt principal
  const [locationId, setLocationId] = useState(() => (type === 'in' ? locations.find((l) => l.is_default) : locations.find((l) => Number(l.quantity) > 0) || locations.find((l) => l.is_default))?.location_id ?? null)
  const here = several ? Number(locations.find((l) => l.location_id === locationId)?.quantity ?? 0) : Number(product.stock_quantity)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isAdjustment = type === 'adjustment'

  const value = parseNumber(quantity)
  const difference = isAdjustment && value !== null ? value - here : null
  const same = difference !== null && Math.abs(difference) < 0.0005

  const submit = async (e) => {
    e.preventDefault()
    if (value === null || (isAdjustment ? value < 0 : value <= 0)) {
      setError(isAdjustment ? 'Indiquez la quantité comptée.' : 'Indiquez une quantité supérieure à zéro.')
      return
    }
    const data = { type }
    if (isAdjustment) data.counted_quantity = value
    else { data.quantity = value; data.reason = reason }
    const unitCost = type === 'in' ? parseNumber(cost) : null
    if (unitCost > 0) data.unit_cost = unitCost
    if (note.trim()) data.note = note.trim()
    if (several && locationId) data.location_id = locationId

    setSaving(true); setError('')
    try {
      const res = await productService.addMovement(product.id, data)
      toast.success('Mouvement enregistré')
      onSaved(res.data.product)
      onClose()
    } catch (err) { setError(apiError(err)); setSaving(false) }
  }

  return (
    <Modal isOpen onClose={onClose} title={TITLES[type]} size="md">
      <form onSubmit={submit}>
        <p style={{ margin: 0, fontSize: 15, color: '#555' }}>{product.name} · en stock : {fmtQty(product.stock_quantity)} {unitFor(product.stock_quantity, product.unit)}</p>

        {several && (
          <>
            <span style={label}>Dépôt</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {locations.map((l) => <Chip key={l.location_id} selected={locationId === l.location_id} onClick={() => { setLocationId(l.location_id); setError('') }}>{l.name} · {fmtQty(l.quantity)}</Chip>)}
            </div>
          </>
        )}

        <label style={label} htmlFor="movement-quantity">{isAdjustment ? 'Quantité comptée' : 'Quantité'} ({product.unit})</label>
        <input id="movement-quantity" style={{ ...field, fontSize: 19, fontWeight: 600 }} inputMode="decimal" autoFocus placeholder="0"
          value={quantity} onChange={(e) => { setQuantity(e.target.value); setError('') }} />

        {difference !== null && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 10, padding: '9px 12px', borderRadius: 10, background: '#F1F3F5', fontSize: 15, color: '#000' }}>
            <span>Écart avec le stock affiché</span>
            <strong style={{ color: same ? '#555' : difference > 0 ? '#2E7D32' : '#C62828' }}>
              {same ? 'Aucun' : `${difference > 0 ? '+' : '−'}${fmtQty(Math.abs(difference))} ${unitFor(difference, product.unit)}`}
            </strong>
          </div>
        )}

        {!isAdjustment && (
          <>
            <span style={label}>Motif</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {STOCK_REASONS[type].map(([code, text]) => <Chip key={code} selected={reason === code} onClick={() => setReason(code)}>{text}</Chip>)}
            </div>
          </>
        )}

        {type === 'in' && seeCost && (
          <>
            <label style={label} htmlFor="movement-cost">Prix d'achat unitaire (facultatif)</label>
            <input id="movement-cost" style={field} inputMode="decimal" placeholder="0" value={cost} onChange={(e) => setCost(e.target.value)} />
            <p style={hint}>S'il est renseigné, il met à jour le coût d'achat moyen du produit.</p>
          </>
        )}

        <label style={label} htmlFor="movement-note">Note (facultatif)</label>
        <input id="movement-note" style={field} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder={isAdjustment ? 'Ex. Inventaire de fin de mois' : 'Ex. Livraison de M. Kossi'} />

        {error && <p role="alert" style={{ margin: '12px 0 0', fontSize: 15, color: '#E53935' }}>{error}</p>}

        <button type="submit" disabled={saving}
          style={{ width: '100%', marginTop: 18, padding: 14, background: PRIMARY, color: '#fff', border: 'none', borderRadius: 25, fontSize: 17, fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </form>
    </Modal>
  )
}
