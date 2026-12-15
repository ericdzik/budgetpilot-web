import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import ConfirmDialog from '../ui/ConfirmDialog'
import { productService, apiError, fmtMoney } from '../../services/productService'

const PRIMARY = '#1E88E5'

/** Réglages du stock de l'entreprise : refuser ou non les ventes qui dépassent le stock. */
export default function StockSettingsModal({ isOpen, onClose, blockNegative, onChanged }) {
  const [block, setBlock] = useState(!!blockNegative)
  const [busy, setBusy] = useState(false)
  const [locations, setLocations] = useState([])
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState(null)   // { id, name }
  const [removing, setRemoving] = useState(null)

  const loadLocations = async () => {
    try { setLocations((await productService.locations()).data.locations || []) } catch { /* la section reste vide */ }
  }

  useEffect(() => { if (isOpen) { setBlock(!!blockNegative); setEditing(null); setNewName(''); loadLocations() } }, [isOpen, blockNegative])

  const saveLocation = async (action, success) => {
    setBusy(true)
    try {
      const res = await action()
      setLocations(res.data.locations || [])
      toast.success(success)
      return true
    } catch (e) { toast.error(apiError(e)); return false }
    finally { setBusy(false) }
  }

  const add = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    if (await saveLocation(() => productService.createLocation(newName.trim()), 'Dépôt créé')) setNewName('')
  }

  const rename = async (e) => {
    e.preventDefault()
    if (!editing?.name.trim()) return
    if (await saveLocation(() => productService.renameLocation(editing.id, editing.name.trim()), 'Dépôt renommé')) setEditing(null)
  }

  const toggle = async () => {
    const next = !block
    setBusy(true)
    setBlock(next)
    try {
      const res = await productService.updateSettings({ block_negative_stock: next })
      setBlock(!!res.data.block_negative_stock)
      toast.success(res.data.message)
      onChanged?.()
    } catch (e) {
      setBlock(!next)
      toast.error(apiError(e))
    } finally { setBusy(false) }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Réglages du stock" size="md">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#111' }}>Refuser les ventes au-delà du stock</div>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: '#666', lineHeight: 1.5 }}>
            {block
              ? 'Une facture dont la quantité dépasse le stock est refusée. Le stock ne passe jamais sous zéro.'
              : 'La vente est enregistrée avec un avertissement et le stock peut passer sous zéro.'}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={block} aria-label="Refuser les ventes au-delà du stock"
          onClick={toggle} disabled={busy}
          style={{ flexShrink: 0, width: 46, height: 26, borderRadius: 13, border: 'none', padding: 2, cursor: busy ? 'default' : 'pointer', background: block ? PRIMARY : '#cfd4da', transition: 'background .2s', display: 'flex', justifyContent: block ? 'flex-end' : 'flex-start' }}>
          <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.3)' }} />
        </button>
      </div>
      <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid #ECEFF1' }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: '#111' }}>Dépôts</div>
        <p style={{ margin: '4px 0 10px', fontSize: 14, color: '#666', lineHeight: 1.5 }}>
          Magasin, réserve, boutique… Chaque dépôt a son propre stock ; les ventes sortent du dépôt principal.
        </p>
        {locations.map((l) => (
          <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid #F1F3F5' }}>
            {editing?.id === l.id ? (
              <form onSubmit={rename} style={{ flex: 1, display: 'flex', gap: 6, minWidth: 0 }}>
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80} autoFocus aria-label="Nom du dépôt"
                  style={{ flex: 1, minWidth: 0, padding: '8px 10px', borderRadius: 10, border: '1px solid #e0e0e0', fontSize: 15 }} />
                <button type="submit" disabled={busy} style={{ padding: '8px 12px', borderRadius: 10, border: 'none', background: PRIMARY, color: '#fff', fontSize: 14, cursor: 'pointer' }}>OK</button>
              </form>
            ) : (
              <>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#000', overflowWrap: 'anywhere' }}>{l.name}</div>
                  <div style={{ fontSize: 13, color: '#888' }}>{l.is_default ? 'Dépôt principal · ' : ''}{l.products_count} produit{l.products_count > 1 ? 's' : ''} · valeur {fmtMoney(l.stock_value)}</div>
                </div>
                <button type="button" onClick={() => setEditing({ id: l.id, name: l.name })} style={{ padding: '6px 10px', borderRadius: 10, border: '1px solid #e0e0e0', background: '#fff', fontSize: 14, cursor: 'pointer' }}>Renommer</button>
                {!l.is_default && <button type="button" onClick={() => setRemoving(l)} style={{ padding: '6px 10px', borderRadius: 10, border: '1px solid #f3c1c1', background: '#fff', color: '#C62828', fontSize: 14, cursor: 'pointer' }}>Supprimer</button>}
              </>
            )}
          </div>
        ))}
        <form onSubmit={add} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={80} placeholder="Nouveau dépôt (ex. Réserve)" aria-label="Nouveau dépôt"
            style={{ flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: 12, border: '1px solid #e0e0e0', fontSize: 15 }} />
          <button type="submit" disabled={busy || !newName.trim()} style={{ padding: '10px 14px', borderRadius: 12, border: 'none', background: PRIMARY, color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', opacity: busy || !newName.trim() ? 0.5 : 1 }}>Ajouter</button>
        </form>
      </div>
      <ConfirmDialog
        open={!!removing}
        confirmColor="#C62828"
        title="Supprimer ce dépôt ?"
        message={`« ${removing?.name} » sera supprimé. Son historique reste lisible. Un dépôt qui contient encore du stock ne peut pas être supprimé.`}
        confirmLabel="Supprimer"
        onCancel={() => setRemoving(null)}
        onConfirm={async () => { const l = removing; setRemoving(null); await saveLocation(() => productService.deleteLocation(l.id), 'Dépôt supprimé') }}
      />
      <button type="button" onClick={onClose}
        style={{ width: '100%', marginTop: 20, padding: '12px 0', background: '#000', color: '#fff', border: 'none', borderRadius: 8, fontSize: 16, cursor: 'pointer' }}>
        Fermer
      </button>
    </Modal>
  )
}
