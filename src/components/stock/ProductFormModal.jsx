import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import { productService, STOCK_UNITS, apiError } from '../../services/productService'

const PRIMARY = '#1E88E5'
const field = { width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #e0e0e0', background: '#fff', fontSize: 14, color: '#111', outline: 'none', boxSizing: 'border-box' }
const label = { display: 'block', fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6 }

const EMPTY = { name: '', reference: '', category_id: '', unit: 'pièce', sale_price: '', purchase_price: '', min_stock: '', track_stock: true }

/** Fiche produit : création et modification. Le stock lui-même ne se règle jamais ici (il vient des mouvements). */
export default function ProductFormModal({ isOpen, onClose, onSaved, product, categories = [] }) {
  const [form, setForm] = useState(EMPTY)
  const [photo, setPhoto] = useState(null)          // nouveau fichier choisi
  const [removePhoto, setRemovePhoto] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const editing = !!product

  useEffect(() => {
    if (!isOpen) return
    setError(''); setPhoto(null); setRemovePhoto(false)
    setForm(product ? {
      name: product.name || '', reference: product.reference || '', category_id: product.category_id || '',
      unit: product.unit || 'pièce', sale_price: product.sale_price ?? '', purchase_price: product.purchase_price ?? '',
      min_stock: product.min_stock ?? '', track_stock: !!product.track_stock,
    } : EMPTY)
  }, [isOpen, product])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const previewUrl = photo ? URL.createObjectURL(photo) : (!removePhoto ? product?.photo_url : null)

  const submit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Le nom du produit est obligatoire.'); return }
    setSaving(true); setError('')
    const data = {
      name: form.name.trim(),
      reference: form.reference.trim() || null,
      category_id: form.category_id || null,
      unit: form.unit.trim() || 'pièce',
      sale_price: form.sale_price === '' ? 0 : form.sale_price,
      purchase_price: form.purchase_price === '' ? 0 : form.purchase_price,
      track_stock: form.track_stock,
      min_stock: form.track_stock ? (form.min_stock === '' ? 0 : form.min_stock) : 0,
    }
    if (photo) data.photo = photo
    else if (removePhoto) data.remove_photo = true
    try {
      const res = editing ? await productService.update(product.id, data) : await productService.create(data)
      toast.success(editing ? 'Produit modifié' : 'Produit créé')
      onSaved?.(res.data.product)
      onClose()
    } catch (err) { setError(apiError(err)) }
    finally { setSaving(false) }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={editing ? 'Modifier le produit' : 'Nouveau produit'} size="lg">
      <form onSubmit={submit}>
        <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
          <div style={{ flexShrink: 0 }}>
            <div onClick={() => fileRef.current?.click()} title="Choisir une photo"
              style={{ width: 96, height: 96, borderRadius: 14, border: '1px dashed #cfd8dc', background: '#f7f9fa', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden', position: 'relative' }}>
              {previewUrl ? <img src={previewUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <ImagePlus size={26} color="#90a4ae" />}
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { setPhoto(e.target.files?.[0] || null); setRemovePhoto(false) }} />
            {previewUrl && (
              <button type="button" onClick={() => { setPhoto(null); setRemovePhoto(true); if (fileRef.current) fileRef.current.value = '' }}
                style={{ marginTop: 6, background: 'none', border: 'none', color: '#E53935', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, padding: 0 }}>
                <X size={12} /> Retirer la photo
              </button>
            )}
          </div>
          <div style={{ flex: 1 }}>
            <label style={label}>Nom du produit *</label>
            <input style={field} value={form.name} maxLength={150} onChange={set('name')} placeholder="Ex. Sac de riz 25 kg" autoFocus />
            <label style={{ ...label, marginTop: 12 }}>Référence</label>
            <input style={field} value={form.reference} maxLength={60} onChange={set('reference')} placeholder="Ex. RIZ-25 (facultatif)" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
          <div>
            <label style={label}>Catégorie</label>
            <select style={field} value={form.category_id} onChange={set('category_id')}>
              <option value="">Sans catégorie</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={label}>Unité</label>
            <input style={field} list="stock-units" value={form.unit} maxLength={30} onChange={set('unit')} placeholder="pièce, kg, litre…" />
            <datalist id="stock-units">{STOCK_UNITS.map((u) => <option key={u} value={u} />)}</datalist>
          </div>
          <div>
            <label style={label}>Prix de vente</label>
            <input style={field} type="number" min="0" step="any" inputMode="decimal" value={form.sale_price} onChange={set('sale_price')} placeholder="0" />
          </div>
          <div>
            <label style={label}>Prix d'achat</label>
            <input style={field} type="number" min="0" step="any" inputMode="decimal" value={form.purchase_price} onChange={set('purchase_price')} placeholder="0" />
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', background: '#f4f8fd', borderRadius: 12, cursor: 'pointer', marginBottom: 14 }}>
          <input type="checkbox" checked={form.track_stock} onChange={(e) => setForm((f) => ({ ...f, track_stock: e.target.checked }))} style={{ marginTop: 3 }} />
          <span>
            <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#111' }}>Suivre le stock de ce produit</span>
            <span style={{ display: 'block', fontSize: 12, color: '#777', marginTop: 2 }}>Décochez pour un service ou une prestation : il se choisit dans un devis sans gérer de quantité.</span>
          </span>
        </label>

        {form.track_stock && (
          <div style={{ marginBottom: 14, maxWidth: 260 }}>
            <label style={label}>Seuil d'alerte (stock minimum)</label>
            <input style={field} type="number" min="0" step="any" inputMode="decimal" value={form.min_stock} onChange={set('min_stock')} placeholder="0" />
            <p style={{ margin: '6px 0 0', fontSize: 12, color: '#888' }}>Vous serez prévenu quand le stock descend à ce niveau.</p>
          </div>
        )}

        {editing && form.track_stock && (
          <p style={{ margin: '0 0 14px', fontSize: 12, color: '#888', background: '#fafafa', padding: '8px 12px', borderRadius: 10 }}>
            La quantité en stock ne se modifie pas ici : elle évolue avec les entrées, sorties et ajustements.
          </p>
        )}

        {error && <p style={{ margin: '0 0 12px', fontSize: 13, color: '#E53935' }}>{error}</p>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" onClick={onClose} style={{ padding: '10px 18px', background: '#fff', border: '1px solid #e0e0e0', borderRadius: 10, fontSize: 14, cursor: 'pointer' }}>Annuler</button>
          <button type="submit" disabled={saving}
            style={{ padding: '10px 22px', background: PRIMARY, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Enregistrement…' : (editing ? 'Enregistrer' : 'Créer le produit')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
