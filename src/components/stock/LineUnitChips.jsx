import { fmtQty } from '../../services/productService'

const PRIMARY = '#1E88E5'

/**
 * Conditionnement d'une ligne de facture ou de dépense : l'unité de base du produit (« pièce ») ou l'un de ses
 * conditionnements (« carton de 24 »). Rien ne s'affiche tant que le produit n'en a pas.
 * `onChange(unit | null)` ; null = unité de base.
 */
export default function LineUnitChips({ product, unitId, onChange, verb = 'Vendu en' }) {
  const units = product?.units || []
  if (!product?.id || units.length === 0) return null

  const chip = (active) => ({
    padding: '5px 12px', borderRadius: 16, fontSize: 14, cursor: 'pointer', border: `1px solid ${active ? PRIMARY : '#e0e0e0'}`,
    background: active ? '#E3F2FD' : '#fff', color: active ? '#1565C0' : '#333', fontWeight: active ? 600 : 400,
  })

  return (
    <div role="group" aria-label={verb} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 }}>
      <span style={{ fontSize: 14, color: '#666' }}>{verb} :</span>
      <button type="button" style={chip(!unitId)} aria-pressed={!unitId} onClick={() => onChange(null)}>{product.unit || 'unité'}</button>
      {units.map((u) => (
        <button key={u.id} type="button" style={chip(unitId === u.id)} aria-pressed={unitId === u.id} onClick={() => onChange(u)}>
          {u.name} de {fmtQty(u.factor)}
        </button>
      ))}
    </div>
  )
}
