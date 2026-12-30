import ProductThumb from '../components/stock/ProductThumb'
import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Search, Package, Tags, ChevronRight, History, Settings, Download } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Header from '../components/layout/Header'
import Button from '../components/ui/Button'
import Spinner from '../components/ui/Spinner'
import CustomSelect from '../components/ui/CustomSelect'
import EmptyState from '../components/ui/EmptyState'
import ProductFormModal from '../components/stock/ProductFormModal'
import CategoriesModal from '../components/stock/CategoriesModal'
import ExportModal from '../components/stock/ExportModal'
import StockSettingsModal from '../components/stock/StockSettingsModal'
import stockStatus from '../components/stock/stockStatus'
import PAGE_MIN_HEIGHT from '../components/stock/pageHeight'
import { productService, fmtQty, fmtMoney, apiError, unitFor } from '../services/productService'
import useCan from '../hooks/useCan'
import useMediaQuery from '../hooks/useMediaQuery'
import iconOut from '../assets/stock/stock_rupture.svg'
import iconLow from '../assets/stock/stock_faible.svg'
import iconTotal from '../assets/stock/stock_total.svg'

const PRIMARY = '#1E88E5'
const BG_PAGE = '#f4f6f8'

const FILTERS = [
  { value: 'active', label: 'Tous' },
  { value: 'out', label: 'En rupture' },
  { value: 'low', label: 'Faible' },
  { value: 'archived', label: 'Archivés' },
]

/** Pastille d'état du stock d'un produit. */
function StockBadge({ product }) {
  const status = stockStatus(product)
  return <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: 8, background: status.tint, color: status.color, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>{status.label}</span>
}

/** Tuile de synthèse. Avec `onClick`, elle sert de raccourci vers un filtre. */
function SummaryTile({ label, value, onClick, active, icon }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} {...(onClick ? { type: 'button', 'aria-pressed': active } : {})}
      style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', background: '#E3F2FD', border: `1.5px solid ${active ? PRIMARY : 'transparent'}`, borderRadius: 12, padding: '12px 16px', cursor: onClick ? 'pointer' : 'default', minWidth: 0 }}>
      {icon && (
        <span style={{ width: 44, height: 44, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <img src={icon} alt="" width={26} height={26} />
        </span>
      )}
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 17, fontWeight: 700, color: '#000' }}>{label}</span>
        <span style={{ display: 'block', fontSize: 24, fontWeight: 700, color: '#000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
      </span>
    </Tag>
  )
}

export default function StockPage() {
  const can = useCan()
  const canWrite = can('products.write')
  const seeSale = can('stock.see_sale_price')
  const seeCost = can('stock.see_cost')
  const narrow = useMediaQuery('(max-width: 600px)')
  const navigate = useNavigate()
  // Le filtre est dans l'adresse : on le retrouve en revenant d'une fiche produit
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = FILTERS.some((f) => f.value === searchParams.get('filter')) ? searchParams.get('filter') : 'active'

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [summary, setSummary] = useState(null)
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [loadedOnce, setLoadedOnce] = useState(false)

  // Recherche : on attend la fin de la frappe
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const loadCategories = useCallback(async () => {
    try { setCategories((await productService.categories()).data.categories || []) } catch { /* la liste reste sans filtre */ }
  }, [])

  const loadSummary = useCallback(async () => {
    try { setSummary((await productService.summary()).data) } catch { /* la synthèse reste à sa dernière valeur */ }
  }, [])

  const setFilter = (value) => {
    setPage(1)
    setSearchParams(value === 'active' ? {} : { filter: value }, { replace: true })
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, per_page: 30 }
      if (debounced) params.q = debounced
      if (categoryId) params.category_id = categoryId
      if (filter === 'out' || filter === 'low') params.stock = filter
      if (filter === 'archived') params.archived = 'only'
      const res = await productService.list(params)
      setProducts(res.data.data || [])
      setMeta({ current: res.data.current_page, last: res.data.last_page, total: res.data.total })
    } catch (err) { toast.error(apiError(err, 'Impossible de charger le catalogue')) }
    finally { setLoading(false); setLoadedOnce(true) }
  }, [page, debounced, categoryId, filter])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadCategories() }, [loadCategories])
  useEffect(() => { loadSummary() }, [loadSummary])

  const openCreate = () => setFormOpen(true)
  const openDetail = (p) => navigate(`/stock/${p.id}`)
  const reloadAll = () => { load(); loadCategories(); loadSummary() }

  const hasFilters = !!(debounced || categoryId || filter !== 'active')

  // Offre gratuite : la gestion de stock n'est pas incluse
  if (summary && summary.stock_included === false) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: PAGE_MIN_HEIGHT }}>
        <Header title="Stock" />
        <div style={{ flex: 1, background: BG_PAGE, padding: '24px 16px' }}>
          <EmptyState
            icon={Package}
            title="La gestion de stock n'est pas incluse dans l'offre gratuite"
            description="Passez à une offre payante pour créer vos produits, suivre vos entrées et sorties et être prévenu des ruptures."
            action={
              <Link to="/subscription" style={{ display: 'inline-block', padding: '10px 22px', background: PRIMARY, color: '#fff', borderRadius: 50, fontWeight: 600, fontSize: 14, textDecoration: 'none' }}>
                Voir les offres
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: PAGE_MIN_HEIGHT }}>
      <Header
        title="Stock"
        actions={
          <>
            <Link to="/stock/history" aria-label="Historique des mouvements"
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: narrow ? '10px 11px' : '10px 18px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 16, fontWeight: 600, textDecoration: 'none' }}>
              <History size={16} /> {!narrow && 'Historique'}
            </Link>
            <button onClick={() => setCategoriesOpen(true)} aria-label="Catégories"
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: narrow ? '10px 11px' : '10px 18px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
              <Tags size={16} /> {!narrow && 'Catégories'}
            </button>
            <button onClick={() => setExportOpen(true)} aria-label="Exporter"
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: narrow ? '10px 11px' : '10px 18px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
              <Download size={16} /> {!narrow && 'Exporter'}
            </button>
            {canWrite && (
              <button onClick={() => setSettingsOpen(true)} aria-label="Réglages du stock"
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: narrow ? '10px 11px' : '10px 18px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
                <Settings size={16} /> {!narrow && 'Réglages'}
              </button>
            )}
            {canWrite && (
              <button onClick={openCreate}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: narrow ? '10px 12px' : '10px 20px', background: PRIMARY, color: '#fff', border: 'none', borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
                <Plus size={16} /> {narrow ? 'Produit' : 'Nouveau produit'}
              </button>
            )}
          </>
        }
      />

      <div style={{ flex: 1, overflowY: 'auto', background: BG_PAGE, padding: 24 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 16 }}>
          {seeCost && <SummaryTile label="Valeur du stock" value={summary ? fmtMoney(summary.stock_value) : '…'} />}
          <SummaryTile label="Ruptures" icon={iconOut} value={summary ? summary.out_of_stock_count : '…'} active={filter === 'out'} onClick={() => setFilter(filter === 'out' ? 'active' : 'out')} />
          <SummaryTile label="Stock faible" icon={iconLow} value={summary ? summary.low_stock_count : '…'} active={filter === 'low'} onClick={() => setFilter(filter === 'low' ? 'active' : 'low')} />
          <SummaryTile label="Produits au total" icon={iconTotal} value={summary ? summary.products_count : '…'} onClick={() => setFilter('active')} />
        </div>

        {/* Barre de recherche et filtres */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 380 }}>
            <Search size={15} color="#aaa" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher par nom ou référence…"
              style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 10, border: '1px solid #e0e0e0', fontSize: 16, outline: 'none', boxSizing: 'border-box', background: '#fff' }} />
          </div>
          <div style={{ width: 250 }}>
            <CustomSelect fontSize="16px" value={categoryId} onChange={(value) => { setCategoryId(value); setPage(1) }}
              options={[{ value: '', label: 'Toutes les catégories' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {FILTERS.map((f) => (
              <button key={f.value} onClick={() => setFilter(f.value)} aria-pressed={filter === f.value}
                style={{ height: 42, minWidth: 120, padding: '0 16px', borderRadius: 25, fontSize: 16, cursor: 'pointer', border: `1px solid ${filter === f.value ? PRIMARY : '#e0e0e0'}`, background: filter === f.value ? PRIMARY : 'transparent', color: filter === f.value ? '#fff' : '#757575', fontWeight: filter === f.value ? 600 : 400 }}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !loadedOnce ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><Spinner /></div>
        ) : products.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: 16, padding: '24px 0' }}>
            {(filter === 'out' || filter === 'low') && !debounced && !categoryId ? (
              <EmptyState icon={Package} title={filter === 'out' ? 'Aucune rupture' : 'Aucun stock faible'}
                description={filter === 'out' ? 'Tous vos produits suivis sont en stock.' : "Aucun produit n'a atteint son seuil d'alerte."} />
            ) : hasFilters ? (
              <EmptyState icon={Package} title="Aucun produit trouvé" description="Essayez d'autres mots ou retirez un filtre." />
            ) : (
              <EmptyState icon={Package} title="Votre catalogue est vide"
                description="Ajoutez vos produits pour suivre ce qu'il reste en stock et les choisir en un clic dans vos devis et factures."
                action={canWrite && (
                  <button onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 18px', background: PRIMARY, color: '#fff', border: 'none', borderRadius: 10, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
                    <Plus size={15} /> Ajouter un produit
                  </button>
                )} />
            )}
          </div>
        ) : (
          <div style={{ background: '#fff', borderRadius: 16, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', opacity: loading ? 0.6 : 1, transition: 'opacity 0.15s' }}>
            <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
              <thead>
                <tr style={{ background: '#fafbfc', textAlign: 'left', color: '#888', fontSize: 14, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                  <th style={th}>Produit</th>
                  <th style={th}>Catégorie</th>
                  <th style={{ ...th, textAlign: 'right' }}>Stock</th>
                  <th style={th}>État</th>
                  {seeCost && <th style={{ ...th, textAlign: 'right' }}>Prix d'achat</th>}
                  {seeSale && <th style={{ ...th, textAlign: 'right' }}>Prix de vente</th>}
                  {seeCost && <th style={{ ...th, textAlign: 'right' }}>Valeur</th>}
                  <th style={th} />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} onClick={() => openDetail(p)} style={{ borderTop: '1px solid #f3f3f3', opacity: p.is_archived ? 0.6 : 1, cursor: 'pointer' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#fafcff' }} onMouseLeave={(e) => { e.currentTarget.style.background = '' }}>
                    <td style={{ ...td, boxShadow: `inset 4px 0 0 ${stockStatus(p).color}` }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <ProductThumb product={p} size={40} radius={10} />
                        <div style={{ minWidth: 0 }}>
                          <Link to={`/stock/${p.id}`} onClick={(e) => e.stopPropagation()} style={{ display: 'block', fontWeight: 600, color: '#000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 260 }}>{p.name}</Link>
                          {p.reference && <div style={{ fontSize: 14, color: '#999' }}>{p.reference}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ ...td, color: '#666' }}>{p.category?.name || '—'}</td>
                    <td style={{ ...td, textAlign: 'right', fontWeight: 700 }}>
                      {p.track_stock ? <>{fmtQty(p.stock_quantity)} <span style={{ fontWeight: 400, color: '#999', fontSize: 14 }}>{unitFor(p.stock_quantity, p.unit)}</span></> : '—'}
                    </td>
                    <td style={td}><StockBadge product={p} /></td>
                    {seeCost && <td style={{ ...td, textAlign: 'right', color: '#666' }}>{fmtMoney(p.purchase_price)}</td>}
                    {seeSale && <td style={{ ...td, textAlign: 'right' }}>{fmtMoney(p.sale_price)}</td>}
                    {seeCost && <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>{p.track_stock ? fmtMoney(p.stock_value) : '—'}</td>}
                    <td style={{ ...td, textAlign: 'right' }}><ChevronRight size={18} color="#bbb" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            {meta && meta.last > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderTop: '1px solid #f0f0f0' }}>
                <span style={{ fontSize: 14, color: '#888' }}>Page {meta.current}/{meta.last}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage((n) => n - 1)}>←</Button>
                  <Button variant="secondary" size="sm" disabled={page === meta.last} onClick={() => setPage((n) => n + 1)}>→</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ProductFormModal isOpen={formOpen} onClose={() => setFormOpen(false)} product={null} categories={categories}
        onSaved={reloadAll} onCategoriesChanged={reloadAll} />
      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} what="stock" title="Exporter le stock"
        note={hasFilters ? 'Le fichier contient les produits affichés (recherche, catégorie et filtre appliqués).' : 'Le fichier contient tous les produits actifs, avec leur quantité et la valeur du stock.'}
        params={{ q: debounced || undefined, category_id: categoryId || undefined, stock: filter === 'out' || filter === 'low' ? filter : undefined, archived: filter === 'archived' ? 'only' : undefined }} />
      <StockSettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} blockNegative={summary?.block_negative_stock} onChanged={loadSummary} />
      <CategoriesModal isOpen={categoriesOpen} onClose={() => setCategoriesOpen(false)} canWrite={canWrite}
        onChanged={reloadAll} />
    </div>
  )
}

const th = { padding: '12px 16px', fontWeight: 600 }
const td = { padding: '12px 16px', verticalAlign: 'middle' }
