import { useEffect, useState, useCallback, useRef } from 'react'
import { toast } from 'react-hot-toast'
import { adminService } from '../../services/adminService'

// Suivi des produits créés : par entreprise ou par client (espace dev)

const PRIMARY = '#1E88E5'
const PLAN_LABELS = { freemium: 'Gratuit', basic: 'Basic', pro: 'Pro' }
const PLAN_COLORS = {
  freemium: { bg: '#F5F5F5', fg: '#757575' },
  basic: { bg: '#E3F2FD', fg: '#1E88E5' },
  pro: { bg: '#E8F5E9', fg: '#43A047' },
}

function PlanBadge({ plan }) {
  const c = PLAN_COLORS[plan] || PLAN_COLORS.freemium
  return (
    <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: c.bg, color: c.fg }}>
      {PLAN_LABELS[plan] || plan}
    </span>
  )
}

function Tile({ label, value, hint }) {
  return (
    <div style={{ flex: '1 1 150px', background: '#fff', border: '1px solid #eee', borderRadius: 14, padding: '14px 16px' }}>
      <div style={{ fontSize: 13, color: '#888' }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color: '#111', marginTop: 2 }}>{value ?? '…'}</div>
      {hint && <div style={{ fontSize: 12, color: '#aaa', marginTop: 2 }}>{hint}</div>}
    </div>
  )
}

function formatDate(d) {
  return d ? new Date(d).toLocaleDateString('fr-FR') : '—'
}

const th = { textAlign: 'left', padding: '12px 14px', fontSize: 13, fontWeight: 600, color: '#666', whiteSpace: 'nowrap', background: '#fafafa' }
const td = { padding: '12px 14px', fontSize: 14, color: '#333', borderTop: '1px solid #f0f0f0' }

export default function AdminProductsTrackerPage() {
  const [group, setGroup] = useState('company') // 'company' | 'client'
  const [plan, setPlan] = useState('')
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [totals, setTotals] = useState(null)
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const firstSearch = useRef(true)

  useEffect(() => {
    if (firstSearch.current) { firstSearch.current = false; return }
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await adminService.getProductsTracker({
        group, plan: plan || undefined, search: debounced || undefined, page, per_page: 20,
      })
      setRows(r.data.data || [])
      setTotals(r.data.totals)
      setMeta(r.data.meta)
    } catch {
      toast.error('Erreur de chargement')
    } finally {
      setLoading(false)
    }
  }, [group, plan, debounced, page])

  useEffect(() => { load() }, [load])

  const switchGroup = (g) => { setGroup(g); setPage(1) }
  const byClient = group === 'client'

  const segBtn = (active) => ({
    padding: '9px 18px', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: active ? 600 : 400,
    background: active ? PRIMARY : '#fff', color: active ? '#fff' : '#555',
  })

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: '#111', margin: 0 }}>Suivi des produits</h1>
        <p style={{ fontSize: 14, color: '#888', marginTop: 4 }}>
          Produits créés par entreprise et par client. Les produits supprimés définitivement ne sont plus comptés.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <Tile label="Produits créés" value={totals?.created} />
        <Tile label="Actifs" value={totals?.active} hint={totals ? `${totals.archived} archivé${totals.archived > 1 ? 's' : ''}` : null} />
        <Tile label="Entreprises" value={totals?.companies} hint="avec au moins un produit" />
        <Tile label="Clients" value={totals?.clients} hint="avec au moins un produit" />
        <Tile
          label="Par offre"
          value={totals ? Object.entries(totals.by_plan || {}).map(([p, n]) => `${PLAN_LABELS[p] || p} ${n}`).join(' · ') || '0' : null}
        />
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
        <div style={{ display: 'flex', border: '1.5px solid #e0e0e0', borderRadius: 10, overflow: 'hidden' }}>
          <button style={segBtn(!byClient)} onClick={() => switchGroup('company')}>Par entreprise</button>
          <button style={segBtn(byClient)} onClick={() => switchGroup('client')}>Par client</button>
        </div>
        <input
          type="text"
          placeholder={byClient ? 'Rechercher nom, email…' : 'Rechercher entreprise, nom, email…'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 220, padding: '10px 16px', border: '1.5px solid #e0e0e0', borderRadius: 10, fontSize: 14, color: '#333', outline: 'none', background: '#fff' }}
        />
        <select
          value={plan}
          onChange={(e) => { setPlan(e.target.value); setPage(1) }}
          style={{ padding: '10px 14px', border: '1.5px solid #e0e0e0', borderRadius: 10, fontSize: 14, color: '#333', background: '#fff' }}
        >
          <option value="">Toutes les offres</option>
          <option value="freemium">Gratuit</option>
          <option value="basic">Basic</option>
          <option value="pro">Pro</option>
        </select>
      </div>

      <div style={{ background: '#fff', border: '1px solid #eee', borderRadius: 14, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
          <thead>
            <tr>
              {!byClient && <th style={th}>Entreprise</th>}
              <th style={th}>Client</th>
              <th style={th}>Offre</th>
              {byClient && <th style={{ ...th, textAlign: 'right' }}>Entreprises</th>}
              <th style={{ ...th, textAlign: 'right' }}>Créés</th>
              <th style={{ ...th, textAlign: 'right' }}>Actifs</th>
              <th style={{ ...th, textAlign: 'right' }}>Archivés</th>
              <th style={th}>Dernier ajout</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td style={{ ...td, textAlign: 'center', color: '#999' }} colSpan={8}>Chargement…</td></tr>
            )}
            {!loading && rows.length === 0 && (
              <tr><td style={{ ...td, textAlign: 'center', color: '#999' }} colSpan={8}>Aucun produit créé pour ces critères.</td></tr>
            )}
            {!loading && rows.map((r) => (
              <tr key={byClient ? `u${r.user_id}` : `c${r.company_id}`}>
                {!byClient && <td style={{ ...td, fontWeight: 600 }}>{r.company_name}</td>}
                <td style={td}>
                  <div style={{ fontWeight: byClient ? 600 : 400 }}>{r.user_name}</div>
                  <div style={{ fontSize: 12, color: '#999' }}>{r.email}</div>
                </td>
                <td style={td}><PlanBadge plan={r.plan} /></td>
                {byClient && <td style={{ ...td, textAlign: 'right' }}>{r.companies_count}</td>}
                <td style={{ ...td, textAlign: 'right', fontWeight: 700 }}>{r.created}</td>
                <td style={{ ...td, textAlign: 'right' }}>{r.active}</td>
                <td style={{ ...td, textAlign: 'right', color: r.archived ? '#FB8C00' : '#aaa' }}>{r.archived}</td>
                <td style={td}>{formatDate(r.last_created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta.last_page > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginTop: 16 }}>
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}
            style={{ padding: '8px 16px', border: '1.5px solid #e0e0e0', borderRadius: 10, background: '#fff', cursor: page <= 1 ? 'default' : 'pointer', opacity: page <= 1 ? 0.5 : 1 }}>
            Précédent
          </button>
          <span style={{ fontSize: 14, color: '#666' }}>Page {meta.current_page} sur {meta.last_page}</span>
          <button disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}
            style={{ padding: '8px 16px', border: '1.5px solid #e0e0e0', borderRadius: 10, background: '#fff', cursor: page >= meta.last_page ? 'default' : 'pointer', opacity: page >= meta.last_page ? 0.5 : 1 }}>
            Suivant
          </button>
        </div>
      )}
    </div>
  )
}
