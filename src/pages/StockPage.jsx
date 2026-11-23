import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Package, Tags, Pencil, Archive, ArchiveRestore, Trash2, AlertTriangle } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Header from '../components/layout/Header'
import Button from '../components/ui/Button'
import Spinner from '../components/ui/Spinner'
import EmptyState from '../components/ui/EmptyState'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import ProductFormModal from '../components/stock/ProductFormModal'
import CategoriesModal from '../components/stock/CategoriesModal'
import { productService, fmtQty, fmtMoney, apiError } from '../services/productService'
import useCan from '../hooks/useCan'

const PRIMARY = '#1E88E5'
const BG_PAGE = '#f4f6f8'

const FILTERS = [
  { value: 'active', label: 'Produits' },
  { value: 'low', label: 'Stock faible' },
  { value: 'archived', label: 'Archivés' },
]

/** Pastille d'état du stock d'un produit. */
function StockBadge({ product }) {
  if (!product.track_stock) return <span style={badge('#ECEFF1', '#607D8B')}>Non suivi</span>
  if (product.is_out_of_stock) return <span style={badge('#FFEBEE', '#E53935')}>Rupture</span>
  if (product.is_low_stock) return <span style={badge('#FFF3E0', '#E65100')}>Stock faible</span>
  return <span style={badge('#E8F5E9', '#2E7D32')}>En stock</span>
}

const badge = (bg, color) => ({ display: 'inline-block', padding: '2px 10px', borderRadius: 8, background: bg, color, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' })

export default function StockPage() {
  const can = useCan()
  const canWrite = can('products.write')
  const canDelete = can('products.delete')

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [filter, setFilter] = useState('active')
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)   // { title, message, label, color, action }
  const [limitError, setLimitError] = useState(null)
  const [loadedOnce, setLoadedOnce] = useState(false)

  // Recherche : on attend la fin de la frappe
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const loadCategories = useCallback(async () => {
    try { setCategories((await productService.categories()).data.categories || []) } catch { /* la liste reste sans filtre */ }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, per_page: 30 }
      if (debounced) params.q = debounced
      if (categoryId) params.category_id = categoryId
      if (filter === 'low') params.low_stock = 1
      if (filter === 'archived') params.archived = 'only'
      const res = await productService.list(params)
      setProducts(res.data.data || [])
      setMeta({ current: res.data.current_page, last: res.data.last_page, total: res.data.total })
    } catch (err) { toast.error(apiError(err, 'Impossible de charger le catalogue')) }
    finally { setLoading(false); setLoadedOnce(true) }
  }, [page, debounced, categoryId, filter])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadCategories() }, [loadCategories])

  const openCreate = () => { setEditing(null); setLimitError(null); setFormOpen(true) }
  const openEdit = (p) => { setEditing(p); setFormOpen(true) }

  const run = async (fn, success) => {
    try { await fn(); toast.success(success); load(); loadCategories() }
    catch (err) {
      if (err?.response?.data?.code === 'product_limit_reached') setLimitError(err.response.data.message)
      toast.error(apiError(err))
    }
  }

  const askArchive = (p) => setConfirm({
    title: 'Archiver ce produit ?', message: `« ${p.name} » disparaîtra du catalogue et des choix dans les documents. Son historique est conservé et vous pourrez le restaurer.`,
    label: 'Archiver', color: '#FF9800', action: () => run(() => productService.archive(p.id), 'Produit archivé'),
  })
  const askDelete = (p) => setConfirm({
    title: 'Supprimer ce produit ?', message: `« ${p.name} » sera supprimé définitivement. Un produit déjà utilisé dans un document ne peut qu'être archivé.`,
    label: 'Supprimer', color: '#E53935', action: () => run(() => productService.remove(p.id), 'Produit supprimé'),
  })

  const hasFilters = !!(debounced || categoryId || filter !== 'active')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Header
        title="Stock"
        subtitle={meta ? `${meta.total} produit${meta.total > 1 ? 's' : ''}` : ''}
        actions={
          <>
            <button onClick={() => setCategoriesOpen(true)}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              <Tags size={16} /> Catégories
            </button>
            {canWrite && (
              <button onClick={openCreate}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px', background: PRIMARY, color: '#fff', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                <Plus size={16} /> Nouveau produit
              </button>
            )}
          </>
        }
      />

      <div style={{ flex: 1, overflowY: 'auto', background: BG_PAGE, padding: 24 }}>
        {limitError && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#FFF3E0', color: '#E65100', borderRadius: 12, marginBottom: 16, fontSize: 14 }}>
            <AlertTriangle size={18} />
            <span style={{ flex: 1 }}>{limitError}</span>
            <Link to="/subscription" style={{ color: PRIMARY, fontWeight: 600, textDecoration: 'underline' }}>Voir les offres</Link>
          </div>
        )}

        {/* Barre de recherche et filtres */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 380 }}>
            <Search size={15} color="#aaa" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher par nom ou référence…"
              style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 10, border: '1px solid #e0e0e0', fontSize: 14, outline: 'none', boxSizing: 'border-box', background: '#fff' }} />
          </div>
          <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1) }}
            style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid #e0e0e0', fontSize: 14, background: '#fff', outline: 'none' }}>
            <option value="">Toutes les catégories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div style={{ display: 'flex', gap: 6 }}>
            {FILTERS.map((f) => (
              <button key={f.value} onClick={() => { setFilter(f.value); setPage(1) }}
                style={{ padding: '8px 16px', borderRadius: 20, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', background: filter === f.value ? PRIMARY : '#fff', color: filter === f.value ? '#fff' : '#555', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !loadedOnce ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><Spinner /></div>
        ) : products.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: 16, padding: '24px 0' }}>
            {hasFilters ? (
              <EmptyState icon={Package} title="Aucun produit trouvé" description="Essayez d'autres mots ou retirez un filtre." />
            ) : (
              <EmptyState icon={Package} title="Votre catalogue est vide"
                description="Ajoutez vos produits pour suivre ce qu'il reste en stock et les choisir en un clic dans vos devis et factures."
                action={canWrite && (
                  <button onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 18px', background: PRIMARY, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                    <Plus size={15} /> Ajouter un produit
                  </button>
                )} />
            )}
          </div>
        ) : (
          <div style={{ background: '#fff', borderRadius: 16, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', opacity: loading ? 0.6 : 1, transition: 'opacity 0.15s' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#fafbfc', textAlign: 'left', color: '#888', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                  <th style={th}>Produit</th>
                  <th style={th}>Catégorie</th>
                  <th style={{ ...th, textAlign: 'right' }}>Stock</th>
                  <th style={th}>État</th>
                  <th style={{ ...th, textAlign: 'right' }}>Prix d'achat</th>
                  <th style={{ ...th, textAlign: 'right' }}>Prix de vente</th>
                  <th style={{ ...th, textAlign: 'right' }}>Valeur</th>
                  <th style={th} />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} style={{ borderTop: '1px solid #f3f3f3', opacity: p.is_archived ? 0.6 : 1 }}>
                    <td style={td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: 10, background: '#E3F2FD', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                          {p.photo_url ? <img src={p.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Package size={18} color={PRIMARY} />}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 260 }}>{p.name}</div>
                          {p.reference && <div style={{ fontSize: 12, color: '#999' }}>{p.reference}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ ...td, color: '#666' }}>{p.category?.name || '—'}</td>
                    <td style={{ ...td, textAlign: 'right', fontWeight: 700 }}>
                      {p.track_stock ? <>{fmtQty(p.stock_quantity)} <span style={{ fontWeight: 400, color: '#999', fontSize: 12 }}>{p.unit}</span></> : '—'}
                    </td>
                    <td style={td}><StockBadge product={p} /></td>
                    <td style={{ ...td, textAlign: 'right', color: '#666' }}>{fmtMoney(p.purchase_price)}</td>
                    <td style={{ ...td, textAlign: 'right' }}>{fmtMoney(p.sale_price)}</td>
                    <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>{p.track_stock ? fmtMoney(p.stock_value) : '—'}</td>
                    <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {canWrite && <button title="Modifier" onClick={() => openEdit(p)} style={iconBtn(PRIMARY)}><Pencil size={16} /></button>}
                      {canDelete && (p.is_archived
                        ? <button title="Restaurer" onClick={() => run(() => productService.restore(p.id), 'Produit restauré')} style={iconBtn('#388E3C')}><ArchiveRestore size={16} /></button>
                        : <button title="Archiver" onClick={() => askArchive(p)} style={iconBtn('#FF9800')}><Archive size={16} /></button>)}
                      {canDelete && <button title="Supprimer" onClick={() => askDelete(p)} style={iconBtn('#E53935')}><Trash2 size={16} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {meta && meta.last > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderTop: '1px solid #f0f0f0' }}>
                <span style={{ fontSize: 12, color: '#888' }}>Page {meta.current}/{meta.last}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage((n) => n - 1)}>←</Button>
                  <Button variant="secondary" size="sm" disabled={page === meta.last} onClick={() => setPage((n) => n + 1)}>→</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ProductFormModal isOpen={formOpen} onClose={() => setFormOpen(false)} product={editing} categories={categories}
        onSaved={() => { load(); loadCategories() }} />
      <CategoriesModal isOpen={categoriesOpen} onClose={() => setCategoriesOpen(false)} canWrite={canWrite}
        onChanged={() => { loadCategories(); load() }} />
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.label}
        confirmColor={confirm?.color}
        icon={confirm?.label === 'Supprimer' ? 'delete' : 'warning'}
        onConfirm={() => { const a = confirm?.action; setConfirm(null); a?.() }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}

const th = { padding: '12px 16px', fontWeight: 600 }
const td = { padding: '12px 16px', verticalAlign: 'middle' }
const iconBtn = (color) => ({ background: 'none', border: 'none', cursor: 'pointer', color, padding: 6, marginLeft: 2, display: 'inline-flex' })
