import { useEffect, useState } from 'react'
import { Pencil, Trash2, Check, X } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import Spinner from '../ui/Spinner'
import ConfirmDialog from '../ui/ConfirmDialog'
import { productService, apiError } from '../../services/productService'

const PRIMARY = '#1E88E5'
const input = { flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #e0e0e0', fontSize: 16, outline: 'none', boxSizing: 'border-box' }

/** Catégories de produits de l'entreprise : ajouter, renommer, supprimer (les produits restent, sans catégorie). */
export default function CategoriesModal({ isOpen, onClose, onChanged, canWrite }) {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await productService.categories()
      setCategories(res.data.categories || [])
    } catch (e) { toast.error(apiError(e, 'Impossible de charger les catégories')) }
    finally { setLoading(false) }
  }

  useEffect(() => { if (isOpen) load() }, [isOpen])

  const run = async (fn, success) => {
    setBusy(true)
    try { await fn(); toast.success(success); await load(); onChanged?.() }
    catch (e) { toast.error(apiError(e)) }
    finally { setBusy(false) }
  }

  const add = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    await run(() => productService.createCategory(name.trim()), 'Catégorie ajoutée')
    setName('')
  }

  const save = async () => {
    if (!editName.trim()) return
    await run(() => productService.updateCategory(editingId, editName.trim()), 'Catégorie renommée')
    setEditingId(null)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Catégories de produits" size="md">
      {canWrite && (
        <form onSubmit={add} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <input style={input} placeholder="Nouvelle catégorie (ex. Boissons)" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <button type="submit" disabled={busy || !name.trim()}
            style={{ padding: '10px 18px', background: PRIMARY, color: '#fff', border: 'none', borderRadius: 10, fontWeight: 600, fontSize: 16, cursor: 'pointer', opacity: busy || !name.trim() ? 0.5 : 1 }}>
            Ajouter
          </button>
        </form>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}><Spinner /></div>
      ) : categories.length === 0 ? (
        <p style={{ color: '#888', fontSize: 16, textAlign: 'center', margin: '16px 0' }}>Aucune catégorie pour l'instant.</p>
      ) : (
        <div>
          {categories.map((c) => (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 0', borderBottom: '1px solid #f3f3f3' }}>
              {editingId === c.id ? (
                <>
                  <input style={input} value={editName} maxLength={80} autoFocus onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditingId(null) }} />
                  <button onClick={save} disabled={busy} title="Enregistrer" style={iconBtn('#388E3C')}><Check size={16} /></button>
                  <button onClick={() => setEditingId(null)} title="Annuler" style={iconBtn('#888')}><X size={16} /></button>
                </>
              ) : (
                <>
                  <span style={{ flex: 1, fontSize: 16, color: '#111', fontWeight: 500 }}>{c.name}</span>
                  <span style={{ fontSize: 14, color: '#999' }}>{c.products_count} produit{c.products_count > 1 ? 's' : ''}</span>
                  {canWrite && <button onClick={() => { setEditingId(c.id); setEditName(c.name) }} title="Renommer" style={iconBtn(PRIMARY)}><Pencil size={15} /></button>}
                  {canWrite && (
                    <button onClick={() => setToDelete(c)} disabled={busy} title="Supprimer" style={iconBtn('#E53935')}><Trash2 size={15} /></button>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!toDelete}
        icon="delete"
        title="Supprimer la catégorie ?"
        message={toDelete ? `« ${toDelete.name} » sera supprimée. Ses produits restent dans le catalogue, sans catégorie.` : ''}
        confirmLabel="Supprimer"
        confirmColor="#E53935"
        onCancel={() => setToDelete(null)}
        onConfirm={() => { const { id } = toDelete; setToDelete(null); run(() => productService.removeCategory(id), 'Catégorie supprimée') }}
      />
    </Modal>
  )
}

const iconBtn = (color) => ({ background: 'none', border: 'none', cursor: 'pointer', color, padding: 6, display: 'flex' })
