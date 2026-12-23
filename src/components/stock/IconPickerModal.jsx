import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import Modal from '../ui/Modal'
import { PRODUCT_ICONS, ICON_GROUPS, ICON_COLORS, tint } from './productIcons'

const PRIMARY = '#1E88E5'

/** Choix de l'icône d'un produit : recherche, groupes par thème et couleur. */
export default function IconPickerModal({ isOpen, onClose, icon, color, onPick }) {
  const [query, setQuery] = useState('')
  const [chosenColor, setChosenColor] = useState(color || PRIMARY)
  const q = query.trim().toLowerCase()
  const groups = useMemo(() => ICON_GROUPS
    .map((g) => ({ ...g, icons: g.icons.filter((n) => !q || n.includes(q) || g.title.toLowerCase().includes(q)) }))
    .filter((g) => g.icons.length > 0), [q])

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Choisir une icône" size="lg">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #e0e0e0', borderRadius: 12, padding: '0 12px', marginBottom: 12 }}>
        <Search size={16} color="#999" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher (ex. riz, outil, boisson)…"
          style={{ flex: 1, border: 'none', outline: 'none', padding: '11px 0', fontSize: 16, background: 'transparent' }} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        {ICON_COLORS.map((c) => (
          <button key={c} type="button" aria-label={`Couleur ${c}`} onClick={() => setChosenColor(c)}
            style={{ width: 30, height: 30, borderRadius: '50%', background: c, border: chosenColor === c ? '3px solid #000' : '3px solid #fff', boxShadow: '0 0 0 1px #ddd', cursor: 'pointer', padding: 0 }} />
        ))}
      </div>
      {groups.length === 0 && <p style={{ color: '#777', fontSize: 15 }}>Aucune icône ne correspond à cette recherche.</p>}
      {groups.map((g) => (
        <div key={g.title} style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#555', marginBottom: 8 }}>{g.title}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))', gap: 8 }}>
            {g.icons.map((n) => {
              const Icon = PRODUCT_ICONS[n]
              const selected = icon === n
              return (
                <button key={n} type="button" title={n} aria-label={n} onClick={() => onPick(n, chosenColor)}
                  style={{ aspectRatio: '1', borderRadius: 14, border: selected ? `2px solid ${chosenColor}` : '1px solid #eef0f2', background: selected ? tint(chosenColor) : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                  <Icon size={26} color={chosenColor} />
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </Modal>
  )
}
