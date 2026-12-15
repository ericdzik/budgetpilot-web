import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Download, History } from 'lucide-react'
import Header from '../components/layout/Header'
import Spinner from '../components/ui/Spinner'
import CustomSelect from '../components/ui/CustomSelect'
import EmptyState from '../components/ui/EmptyState'
import MovementRow from '../components/stock/MovementRow'
import ExportModal from '../components/stock/ExportModal'
import MovementTotals from '../components/stock/MovementTotals'
import PAGE_MIN_HEIGHT from '../components/stock/pageHeight'
import { productService, apiError } from '../services/productService'

const PRIMARY = '#1E88E5'
const NO_FILTER = { product_id: '', type: '', user_id: '', from: '', to: '' }
const TYPES = [
  { value: '', label: 'Tous les types' },
  { value: 'in', label: 'Entrées' },
  { value: 'out', label: 'Sorties' },
  { value: 'adjustment', label: 'Ajustements' },
]

const dateLabel = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, color: '#555' }
const dateInput = { flex: 1, minWidth: 0, padding: '9px 10px', borderRadius: 10, border: '1px solid #e0e0e0', fontSize: 15, background: '#fff', boxSizing: 'border-box' }

/** Historique de tous les mouvements de l'entreprise, filtrable par produit, type, période et personne. */
export default function StockHistoryPage() {
  const [filters, setFilters] = useState(NO_FILTER)
  const [exportOpen, setExportOpen] = useState(false)
  const [movements, setMovements] = useState([])
  const [authors, setAuthors] = useState([])
  const [totals, setTotals] = useState([])
  const [products, setProducts] = useState([])
  const [meta, setMeta] = useState({ current: 1, last: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const request = useRef(0) // un filtre changé rend caduques les réponses en cours

  const load = useCallback(async (page) => {
    const mine = ++request.current
    setLoading(true)
    setError('')
    try {
      const params = Object.fromEntries(Object.entries({ ...filters, page }).filter(([, value]) => value !== ''))
      const res = await productService.history(params)
      if (mine !== request.current) return
      setMovements((previous) => page === 1 ? res.data.data : [...previous, ...res.data.data])
      setAuthors(res.data.authors || [])
      setTotals(res.data.totals || [])
      setMeta({ current: res.data.current_page, last: res.data.last_page, total: res.data.total })
    } catch (err) {
      if (mine !== request.current) return
      if (page === 1) { setMovements([]); setTotals([]) }
      setError(apiError(err, "Impossible de charger l'historique"))
    } finally {
      if (mine === request.current) setLoading(false)
    }
  }, [filters])

  useEffect(() => { load(1) }, [load])

  useEffect(() => {
    productService.list({ per_page: 100, archived: 1 })
      .then((res) => setProducts((res.data.data || []).filter((p) => p.track_stock)))
      .catch(() => {})
  }, [])

  const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }))
  const filtered = Object.values(filters).some((value) => value !== '')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: PAGE_MIN_HEIGHT }}>
      <Header
        title="Mouvements de stock"
        subtitle={loading && movements.length === 0 ? '' : `${meta.total} mouvement${meta.total > 1 ? 's' : ''}`}
        actions={
          <>
          <button onClick={() => setExportOpen(true)} aria-label="Exporter"
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
            <Download size={16} /> Exporter
          </button>
          <Link to="/stock" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 16, fontWeight: 600, textDecoration: 'none' }}>
            <ArrowLeft size={16} /> Retour au stock
          </Link>
          </>
        }
      />

      <div style={{ flex: 1, overflowY: 'auto', background: '#f4f6f8', padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10, marginBottom: 12 }}>
          <CustomSelect fontSize="15px" value={filters.product_id} onChange={set('product_id')}
            options={[{ value: '', label: 'Tous les produits' }, ...products.map((p) => ({ value: String(p.id), label: p.name }))]} />
          <CustomSelect fontSize="15px" value={filters.type} onChange={set('type')} options={TYPES} />
          <CustomSelect fontSize="15px" value={filters.user_id} onChange={set('user_id')}
            options={[{ value: '', label: 'Tout le monde' }, ...authors.map((a) => ({ value: String(a.id), label: a.name }))]} />
          <label style={dateLabel}>Du <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set('from')(e.target.value)} style={dateInput} /></label>
          <label style={dateLabel}>Au <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set('to')(e.target.value)} style={dateInput} /></label>
        </div>
        {filtered && (
          <button type="button" onClick={() => setFilters(NO_FILTER)}
            style={{ background: 'none', border: 'none', color: PRIMARY, fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: 0, marginBottom: 12 }}>
            Effacer les filtres
          </button>
        )}

        {error && (
          <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', borderRadius: 12, padding: '12px 16px', marginBottom: 12, fontSize: 15 }}>
            {error} <button type="button" onClick={() => load(1)} style={{ background: 'none', border: 'none', color: '#C62828', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}>Réessayer</button>
          </div>
        )}

        <MovementTotals totals={totals} />

        {loading && movements.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><Spinner /></div>
        ) : movements.length === 0 ? (
          !error && (
            <div style={{ background: '#fff', borderRadius: 16, padding: '24px 0' }}>
              <EmptyState icon={History} title="Aucun mouvement"
                description={filtered ? 'Aucun mouvement ne correspond à ces filtres.' : 'Les entrées, sorties et ajustements apparaîtront ici.'} />
            </div>
          )
        ) : (
          <div style={{ background: '#fff', borderRadius: 16, padding: '4px 16px', opacity: loading ? 0.6 : 1 }}>
            {movements.map((m, i) => (
              <div key={m.id} style={{ borderTop: i ? '1px solid #f3f3f3' : 'none' }}>
                <MovementRow movement={m} title={m.product?.name} unit={m.product?.unit} />
              </div>
            ))}
          </div>
        )}

        {meta.current < meta.last && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
            <button type="button" disabled={loading} onClick={() => load(meta.current + 1)}
              style={{ padding: '10px 24px', borderRadius: 25, border: `1px solid ${PRIMARY}`, background: '#fff', color: PRIMARY, fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
              Voir plus
            </button>
          </div>
        )}
      </div>
      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} what="movements" title="Exporter les mouvements"
        note={filtered ? 'Le fichier contient les mouvements affichés (filtres appliqués).' : 'Le fichier contient tous les mouvements de stock (50 000 au maximum, les plus récents).'}
        params={Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''))} />
    </div>
  )
}
