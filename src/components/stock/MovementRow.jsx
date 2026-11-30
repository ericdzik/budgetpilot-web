import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from 'lucide-react'
import { movementLabel, fmtQty } from '../../services/productService'

const shortDate = (value) => value ? new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

/** Ligne d'historique : motif, date et auteur à gauche, variation et stock obtenu à droite. */
export default function MovementRow({ movement, title, unit }) {
  const isEntry = Number(movement.quantity) > 0
  const color = isEntry ? '#2E7D32' : '#C62828'
  const Icon = movement.type === 'adjustment' ? SlidersHorizontal : isEntry ? ArrowDownLeft : ArrowUpRight

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0' }}>
      <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${color}1F`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={17} color={color} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 600, color: '#000', overflowWrap: 'anywhere' }}>{title || movementLabel(movement)}</div>
        <div style={{ fontSize: 14, color: '#888', overflowWrap: 'anywhere' }}>{[title && movementLabel(movement), shortDate(movement.created_at), movement.author].filter(Boolean).join(' · ')}</div>
        {movement.note && <div style={{ fontSize: 14, color: '#555', overflowWrap: 'anywhere' }}>{movement.note}</div>}
      </div>
      <div style={{ textAlign: 'right', maxWidth: '40%', overflowWrap: 'anywhere' }}>
        <div style={{ fontSize: 17, fontWeight: 700, color }}>{isEntry ? '+' : '−'}{fmtQty(Math.abs(movement.quantity))}</div>
        <div style={{ fontSize: 13, color: '#888' }}>stock : {fmtQty(movement.quantity_after)}{unit ? ` ${unit}` : ''}</div>
      </div>
    </div>
  )
}
