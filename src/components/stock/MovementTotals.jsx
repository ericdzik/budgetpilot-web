import { fmtMoney } from '../../services/productService'

/** Montant des entrées, sorties et inventaires d'un historique, par devise. Rien si aucun mouvement n'a de montant. */
export default function MovementTotals({ totals }) {
  const cards = [['Entrées', 'in'], ['Sorties', 'out'], ['Inventaire', 'adjustment']]
    .map(([label, key]) => ({ label, values: (totals || []).filter((t) => Number(t[key]) !== 0).map((t) => `${fmtMoney(t[key])} ${t.currency}`) }))
    .filter((c) => c.values.length)
  if (!cards.length) return null

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 12 }}>
      {cards.map((c) => (
        <div key={c.label} style={{ background: '#E3F2FD', borderRadius: 12, padding: '12px 16px', minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#000' }}>{c.label}</div>
          {c.values.map((v) => <div key={v} style={{ fontSize: 22, fontWeight: 700, color: '#000', overflowWrap: 'anywhere' }}>{v}</div>)}
        </div>
      ))}
    </div>
  )
}
