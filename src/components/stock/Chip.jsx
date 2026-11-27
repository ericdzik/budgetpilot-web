/** Pastille de choix (motif d'un mouvement, unité d'un produit). */
export default function Chip({ selected, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      style={{ padding: '7px 14px', borderRadius: 18, fontSize: 15, cursor: 'pointer', border: `1px solid ${selected ? '#1E88E5' : '#e0e0e0'}`, background: selected ? '#1E88E5' : '#fff', color: selected ? '#fff' : '#555', fontWeight: selected ? 600 : 400 }}>
      {children}
    </button>
  )
}
