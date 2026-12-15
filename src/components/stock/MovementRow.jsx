import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from 'lucide-react'
import { movementLabel, fmtQty, fmtMoney, unitFor } from '../../services/productService'

const shortDate = (value) => value ? new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

/** Ligne d'historique : motif, date et auteur à gauche, variation et stock obtenu à droite. */
export default function MovementRow({ movement, title, unit }) {
  const isEntry = Number(movement.quantity) > 0
  const color = isEntry ? '#2E7D32' : '#C62828'
  const a = movement.amount
  const money = (v) => `${fmtMoney(v)}${a.currency ? ` ${a.currency}` : ''}`
  const Icon = movement.type === 'adjustment' ? SlidersHorizontal : isEntry ? ArrowDownLeft : ArrowUpRight

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0' }}>
      <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${color}1F`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={17} color={color} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 600, color: '#000', overflowWrap: 'anywhere' }}>{title || movementLabel(movement)}</div>
        <div style={{ fontSize: 14, color: '#888', overflowWrap: 'anywhere' }}>{[title && movementLabel(movement), movement.location && movement.location !== 'Principal' && movement.reason !== 'transfer' ? movement.location : null, shortDate(movement.created_at), movement.author].filter(Boolean).join(' · ')}</div>
        {movement.note && <div style={{ fontSize: 14, color: '#555', overflowWrap: 'anywhere' }}>{movement.note}</div>}
        {a && (
          <div style={{ fontSize: 14, color: '#555', overflowWrap: 'anywhere' }}>
            <b style={{ color: '#000' }}>Montant{a.before_tax ? ' HT' : ''} : {money(a.total)}</b>
            {` · ${fmtQty(Math.abs(movement.quantity))} × ${money(a.unit_price)}`}
            {Number(a.line_discount) > 0 && ` · remise article −${money(a.line_discount)}`}
            {Number(a.invoice_discount) > 0 && ` · remise facture −${money(a.invoice_discount)}`}
          </div>
        )}
      </div>
      <div style={{ textAlign: 'right', maxWidth: '40%', overflowWrap: 'anywhere' }}>
        <div style={{ fontSize: 17, fontWeight: 700, color }}>{isEntry ? '+' : '−'}{fmtQty(Math.abs(movement.quantity))}</div>
        <div style={{ fontSize: 13, color: '#888' }}>stock : {fmtQty(movement.quantity_after)}{unit ? ` ${unitFor(movement.quantity_after, unit)}` : ''}</div>
      </div>
    </div>
  )
}
