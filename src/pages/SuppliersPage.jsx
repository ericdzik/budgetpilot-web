import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Truck, ChevronRight } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Header from '../components/layout/Header'
import Spinner from '../components/ui/Spinner'
import CustomSelect from '../components/ui/CustomSelect'
import EmptyState from '../components/ui/EmptyState'
import SupplierFormModal from '../components/supplier/SupplierFormModal'
import PAGE_MIN_HEIGHT from '../components/stock/pageHeight'
import { supplierService, purchasesLabel } from '../services/supplierService'
import { apiError } from '../services/productService'
import useCan from '../hooks/useCan'

const PRIMARY = '#1E88E5'
const SORTS = [{ value: 'az', label: 'A → Z' }, { value: 'za', label: 'Z → A' }, { value: 'recent', label: 'Plus récents' }, { value: 'archived', label: 'Archivés' }]
const th = { padding: '12px 16px', whiteSpace: 'nowrap' }
const td = { padding: '14px 16px', borderTop: '1px solid #f2f2f2' }
const pageButton = { padding: '8px 16px', borderRadius: 10, border: '1px solid #e0e0e0', background: '#fff', cursor: 'pointer', fontSize: 15 }

export default function SuppliersPage() {
  const can = useCan()
  const seeCost = can('stock.see_cost')
  const navigate = useNavigate()
  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [sort, setSort] = useState('az')
  const [page, setPage] = useState(1)
  const [last, setLast] = useState(1)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, q: debounced || undefined }
      if (sort === 'archived') params.archived = 'only'
      else params.sort = sort
      const res = await supplierService.list(params)
      setSuppliers(res.data.data || []); setLast(res.data.last_page || 1)
    } catch (err) { toast.error(apiError(err, 'Impossible de charger les fournisseurs')) }
    finally { setLoading(false) }
  }, [page, debounced, sort])
  useEffect(() => { load() }, [load])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: PAGE_MIN_HEIGHT }}>
      <Header title="Mes fournisseurs" actions={can('suppliers.write') && (
        <button onClick={() => setCreating(true)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px', background: PRIMARY, color: '#fff', border: 'none', borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
          <Plus size={16} /> Nouveau fournisseur
        </button>
      )} />
      <div style={{ flex: 1, background: '#f4f6f8', padding: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 420 }}>
            <Search size={15} color="#aaa" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher par nom ou téléphone…"
              style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 10, border: '1px solid #e0e0e0', fontSize: 16, outline: 'none', boxSizing: 'border-box', background: '#fff' }} />
          </div>
          <div style={{ width: 200 }}>
            <CustomSelect fontSize="16px" value={sort} onChange={(v) => { setSort(v); setPage(1) }} options={SORTS} />
          </div>
        </div>

        {loading && suppliers.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><Spinner /></div>
        ) : suppliers.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: 16, padding: '24px 0' }}>
            <EmptyState icon={Truck} title={debounced || sort === 'archived' ? 'Aucun fournisseur trouvé' : 'Aucun fournisseur'}
              description={debounced || sort === 'archived' ? '' : 'Ajoutez vos fournisseurs pour suivre ce que vous leur achetez.'} />
          </div>
        ) : (
          <div style={{ background: '#fff', borderRadius: 16, overflowX: 'auto', opacity: loading ? 0.6 : 1 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
              <thead>
                <tr style={{ background: '#fafbfc', textAlign: 'left', color: '#888', fontSize: 14, textTransform: 'uppercase' }}>
                  <th style={th}>Nom</th><th style={th}>Téléphone</th><th style={th}>Secteur</th>{seeCost && <th style={{ ...th, textAlign: 'right' }}>Total acheté</th>}<th style={th} />
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id} onClick={() => navigate(`/suppliers/${s.id}`)} tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(`/suppliers/${s.id}`)} style={{ cursor: 'pointer' }}>
                    <td style={{ ...td, fontWeight: 600, minWidth: 140 }}>{s.name}</td>
                    <td style={{ ...td, whiteSpace: 'nowrap' }}>{s.phone || '—'}</td>
                    <td style={td}>{s.sector || '—'}</td>
                    {seeCost && <td style={{ ...td, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{purchasesLabel(s.purchases)}</td>}
                    <td style={td}><ChevronRight size={18} color="#bbb" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {last > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 16 }}>
            <button style={pageButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</button>
            <span>{page} / {last}</span>
            <button style={pageButton} disabled={page >= last} onClick={() => setPage(page + 1)}>Suivant</button>
          </div>
        )}
      </div>
      <SupplierFormModal isOpen={creating} onClose={() => setCreating(false)} onSaved={load} />
    </div>
  )
}
