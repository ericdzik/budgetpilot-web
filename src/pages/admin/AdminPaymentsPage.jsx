import { useEffect, useState, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { adminService } from '../../services/adminService'
import { toast } from 'react-hot-toast'

// ── Badges ───────────────────────────────────────────────────────────────────

function PaymentBadge({ enabled }) {
  return (
    <span style={{
      display: 'inline-block', padding: '3px 10px', borderRadius: '20px',
      fontSize: '12px', fontWeight: '600',
      backgroundColor: enabled ? '#E8F5E9' : '#FFEBEE',
      color: enabled ? '#43A047' : '#FF1744',
    }}>
      {enabled ? 'Activé' : 'Désactivé'}
    </span>
  )
}

function SuspectBadge({ reasons }) {
  return (
    <span title={reasons.join(' · ')} style={{ cursor: 'help' }}>
      <span style={{
        display: 'inline-block', padding: '3px 10px', borderRadius: '20px',
        fontSize: '12px', fontWeight: '600',
        backgroundColor: '#FFF3E0', color: '#FF9800',
      }}>
        Suspect
      </span>
    </span>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(d) {
  return d ? new Date(d).toLocaleDateString('fr-FR') : '—'
}

// ── Composant principal ───────────────────────────────────────────────────────

export default function AdminPaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const [users, setUsers]     = useState([])
  const [meta, setMeta]       = useState({ total: null, current_page: 1, last_page: 1 })
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState(
    searchParams.get('search') || sessionStorage.getItem('admin_payments_search') || ''
  )
  const [page, setPage] = useState(() => {
    const paramPage = searchParams.get('page')
    if (paramPage) return parseInt(paramPage, 10)
    const stored = sessionStorage.getItem('admin_payments_page')
    return stored ? parseInt(stored, 10) : 1
  })

  const [filterEnabled, setFilterEnabled] = useState('all') // 'all' | 'true' | 'false'
  const [filterSuspect, setFilterSuspect] = useState('all') // 'all' | 'true' | 'false'
  const [dateFrom, setDateFrom]           = useState('')    // 'YYYY-MM-DD'
  const [dateTo, setDateTo]               = useState('')    // 'YYYY-MM-DD'
  const [enabledOpen, setEnabledOpen]     = useState(false)
  const [suspectOpen, setSuspectOpen]     = useState(false)
  const enabledRef = useRef(null)
  const suspectRef = useRef(null)

  // Sélection multiple
  const [selected, setSelected]         = useState(new Set())
  const [selectAllMode, setSelectAllMode] = useState(false) // true = tous les IDs filtrés sélectionnés
  const [loadingIds, setLoadingIds]     = useState(false)

  // Modale confirmation toggle individuel
  const [confirmToggle, setConfirmToggle] = useState({ open: false, userId: null, userName: '', currentValue: false })

  // Confirmation action groupée
  const [bulkConfirm, setBulkConfirm] = useState({ open: false, value: false })

  // ── Fermer dropdowns au clic extérieur ──────────────────────────────────────
  useEffect(() => {
    const handleClick = (e) => {
      if (enabledRef.current && !enabledRef.current.contains(e.target)) setEnabledOpen(false)
      if (suspectRef.current && !suspectRef.current.contains(e.target)) setSuspectOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // ── Synchroniser sessionStorage + URL ───────────────────────────────────────
  useEffect(() => {
    sessionStorage.setItem('admin_payments_page', String(page))
    sessionStorage.setItem('admin_payments_search', search)
    const params = {}
    if (page > 1) params.page = String(page)
    if (search) params.search = search
    setSearchParams(params, { replace: true })
  }, [page, search, setSearchParams])

  // ── Fetch ────────────────────────────────────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const r = await adminService.getPaymentsAccess({
        search: search || undefined,
        payments_enabled: filterEnabled !== 'all' ? filterEnabled : undefined,
        is_suspect: filterSuspect !== 'all' ? filterSuspect : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        per_page: 20,
      })
      setUsers(r.data.data || [])
      setMeta({
        total: r.data.total,
        current_page: r.data.current_page,
        last_page: r.data.last_page,
      })
    } catch {
      toast.error('Erreur de chargement')
    } finally {
      setLoading(false)
    }
  }, [search, filterEnabled, filterSuspect, dateFrom, dateTo, page])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  // ── Debounce search ──────────────────────────────────────────────────────────
  const isInitialSearchMount = useRef(true)
  useEffect(() => {
    if (isInitialSearchMount.current) { isInitialSearchMount.current = false; return }
    const t = setTimeout(() => setPage(1), 300)
    return () => clearTimeout(t)
  }, [search])

  // Réinitialiser la sélection quand les filtres changent
  useEffect(() => {
    setSelected(new Set())
    setSelectAllMode(false)
  }, [search, filterEnabled, filterSuspect, dateFrom, dateTo])

  // ── Toggle individuel ────────────────────────────────────────────────────────
  const handleToggleConfirm = async () => {
    try {
      await adminService.togglePaymentAccess(confirmToggle.userId)
      toast.success('Mis à jour')
      setConfirmToggle({ open: false, userId: null, userName: '', currentValue: false })
      fetchUsers()
    } catch {
      toast.error('Erreur lors de la mise à jour')
    }
  }

  // ── Bulk action ───────────────────────────────────────────────────────────────
  const handleBulkConfirm = async () => {
    try {
      await adminService.bulkPaymentAccess(Array.from(selected), bulkConfirm.value)
      toast.success(`${selected.size} compte(s) mis à jour`)
      setSelected(new Set())
      setBulkConfirm({ open: false, value: false })
      fetchUsers()
    } catch {
      toast.error('Erreur lors de la mise à jour groupée')
    }
  }

  // ── Sélection ─────────────────────────────────────────────────────────────────
  const toggleSelect = (id) => {
    setSelectAllMode(false)
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  // Clic sur la checkbox d'en-tête : sélectionne la page courante
  const toggleSelectPage = () => {
    if (selected.size === users.length && !selectAllMode) {
      setSelected(new Set())
      setSelectAllMode(false)
    } else {
      setSelected(new Set(users.map((u) => u.id)))
      setSelectAllMode(false)
    }
  }

  // Bouton "Sélectionner tous les X comptes" : appel API /ids
  const handleSelectAll = async () => {
    setLoadingIds(true)
    try {
      const r = await adminService.getPaymentsAccessIds({
        search: search || undefined,
        payments_enabled: filterEnabled !== 'all' ? filterEnabled : undefined,
        is_suspect: filterSuspect !== 'all' ? filterSuspect : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      })
      setSelected(new Set(r.data.ids))
      setSelectAllMode(true)
      toast.success(`${r.data.total} comptes sélectionnés`)
    } catch {
      toast.error('Erreur lors de la sélection')
    } finally {
      setLoadingIds(false)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div>
      {/* En-tête */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: '700', color: '#111', margin: 0 }}>
          Gestion des paiements
        </h1>
        <p style={{ fontSize: '14px', color: '#888', marginTop: '4px' }}>
          {meta.total != null ? `${meta.total} comptes au total` : ''}
        </p>
      </div>

      {/* Filtres */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Rechercher nom, email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            flex: '1', minWidth: '240px',
            padding: '10px 16px',
            border: '1.5px solid #e0e0e0',
            borderRadius: '10px',
            fontSize: '14px', color: '#333', outline: 'none',
            backgroundColor: '#fff',
          }}
        />

        {/* Dropdown Paiements */}
        <div ref={enabledRef} style={{ position: 'relative' }}>
          <button
            onClick={() => { setEnabledOpen((o) => !o); setSuspectOpen(false) }}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '10px 14px',
              border: filterEnabled !== 'all' ? '1.5px solid #1E88E5' : '1.5px solid #e0e0e0',
              borderRadius: '10px',
              fontSize: '14px',
              color: filterEnabled !== 'all' ? '#1E88E5' : '#333',
              outline: 'none',
              backgroundColor: filterEnabled !== 'all' ? '#E3F2FD' : '#fff',
              cursor: 'pointer',
              fontWeight: filterEnabled !== 'all' ? '600' : '400',
            }}
          >
            Paiements
            {filterEnabled !== 'all' && (
              <span style={{
                backgroundColor: '#1E88E5', color: '#fff', borderRadius: '50%',
                width: '18px', height: '18px', fontSize: '11px', fontWeight: '700',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>1</span>
            )}
            <svg width="16" height="16" viewBox="0 0 12 12" fill="none">
              <path d="M2 4l4 4 4-4" stroke="#1E88E5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          {enabledOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 9999,
              backgroundColor: '#fff', borderRadius: '12px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.14)',
              padding: '6px', minWidth: '180px',
            }}>
              {[
                { v: 'all',   l: 'Tous' },
                { v: 'true',  l: 'Activés' },
                { v: 'false', l: 'Désactivés' },
              ].map((o) => (
                <button
                  key={'enabled-' + o.v}
                  onClick={() => { setFilterEnabled(o.v); setPage(1); setEnabledOpen(false) }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    width: '100%', padding: '10px 14px',
                    border: 'none', borderRadius: '8px',
                    cursor: 'pointer', textAlign: 'left',
                    backgroundColor: filterEnabled === o.v ? '#E3F2FD' : 'transparent',
                    color: filterEnabled === o.v ? '#1E88E5' : '#333',
                    fontSize: '14px',
                  }}
                >
                  {o.l}
                  {filterEnabled === o.v && (
                    <svg width="16" height="16" viewBox="0 0 12 12" fill="none">
                      <path d="M2 5l2.5 2.5L8 3" stroke="#1E88E5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dropdown Suspect */}
        <div ref={suspectRef} style={{ position: 'relative' }}>
          <button
            onClick={() => { setSuspectOpen((o) => !o); setEnabledOpen(false) }}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '10px 14px',
              border: filterSuspect !== 'all' ? '1.5px solid #1E88E5' : '1.5px solid #e0e0e0',
              borderRadius: '10px',
              fontSize: '14px',
              color: filterSuspect !== 'all' ? '#1E88E5' : '#333',
              outline: 'none',
              backgroundColor: filterSuspect !== 'all' ? '#E3F2FD' : '#fff',
              cursor: 'pointer',
              fontWeight: filterSuspect !== 'all' ? '600' : '400',
            }}
          >
            Suspect
            {filterSuspect !== 'all' && (
              <span style={{
                backgroundColor: '#1E88E5', color: '#fff', borderRadius: '50%',
                width: '18px', height: '18px', fontSize: '11px', fontWeight: '700',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>1</span>
            )}
            <svg width="16" height="16" viewBox="0 0 12 12" fill="none">
              <path d="M2 4l4 4 4-4" stroke="#1E88E5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          {suspectOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 9999,
              backgroundColor: '#fff', borderRadius: '12px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.14)',
              padding: '6px', minWidth: '180px',
            }}>
              {[
                { v: 'all',   l: 'Tous' },
                { v: 'true',  l: 'Oui' },
                { v: 'false', l: 'Non' },
              ].map((o) => (
                <button
                  key={'suspect-' + o.v}
                  onClick={() => { setFilterSuspect(o.v); setPage(1); setSuspectOpen(false) }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    width: '100%', padding: '10px 14px',
                    border: 'none', borderRadius: '8px',
                    cursor: 'pointer', textAlign: 'left',
                    backgroundColor: filterSuspect === o.v ? '#E3F2FD' : 'transparent',
                    color: filterSuspect === o.v ? '#1E88E5' : '#333',
                    fontSize: '14px',
                  }}
                >
                  {o.l}
                  {filterSuspect === o.v && (
                    <svg width="16" height="16" viewBox="0 0 12 12" fill="none">
                      <path d="M2 5l2.5 2.5L8 3" stroke="#1E88E5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Filtres date d'inscription */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '13px', color: '#888', whiteSpace: 'nowrap' }}>Inscrit du</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1) }}
            style={{
              padding: '8px 12px',
              border: dateFrom ? '1.5px solid #1E88E5' : '1.5px solid #e0e0e0',
              borderRadius: '10px', fontSize: '13px',
              color: dateFrom ? '#1E88E5' : '#333',
              backgroundColor: dateFrom ? '#E3F2FD' : '#fff',
              outline: 'none', cursor: 'pointer',
            }}
          />
          <span style={{ fontSize: '13px', color: '#888' }}>au</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1) }}
            style={{
              padding: '8px 12px',
              border: dateTo ? '1.5px solid #1E88E5' : '1.5px solid #e0e0e0',
              borderRadius: '10px', fontSize: '13px',
              color: dateTo ? '#1E88E5' : '#333',
              backgroundColor: dateTo ? '#E3F2FD' : '#fff',
              outline: 'none', cursor: 'pointer',
            }}
          />
          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo(''); setPage(1) }}
              style={{
                padding: '6px 10px', borderRadius: '8px',
                border: 'none', backgroundColor: '#FFEBEE',
                color: '#FF1744', fontSize: '12px', fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Barre d'action groupée */}
      {selected.size > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '12px',
          padding: '10px 16px', marginBottom: '12px',
          backgroundColor: '#E3F2FD', borderRadius: '10px',
          flexWrap: 'wrap',
        }}>
          <span style={{ fontSize: '14px', color: '#1E88E5', fontWeight: '600' }}>
            {selectAllMode
              ? `Tous les ${selected.size} comptes sélectionnés`
              : `${selected.size} sélectionné(s) sur cette page`
            }
          </span>
          {/* Bouton "Sélectionner tout" si pas encore en mode total */}
          {!selectAllMode && meta.total > users.length && (
            <button
              onClick={handleSelectAll}
              disabled={loadingIds}
              style={{
                padding: '6px 14px', borderRadius: '20px',
                border: '1.5px solid #1E88E5', backgroundColor: 'transparent',
                color: '#1E88E5', fontSize: '13px', fontWeight: '600',
                cursor: loadingIds ? 'wait' : 'pointer',
              }}
            >
              {loadingIds ? 'Chargement...' : `Sélectionner les ${meta.total} comptes`}
            </button>
          )}
          <button
            onClick={() => setBulkConfirm({ open: true, value: true })}
            style={{
              padding: '6px 14px', borderRadius: '20px',
              border: 'none', backgroundColor: '#43A047', color: '#fff',
              fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            }}
          >
            Activer tout
          </button>
          <button
            onClick={() => setBulkConfirm({ open: true, value: false })}
            style={{
              padding: '6px 14px', borderRadius: '20px',
              border: 'none', backgroundColor: '#FF1744', color: '#fff',
              fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            }}
          >
            Désactiver tout
          </button>
          <button
            onClick={() => { setSelected(new Set()); setSelectAllMode(false) }}
            style={{
              padding: '6px 14px', borderRadius: '20px',
              border: '1.5px solid #1E88E5', backgroundColor: 'transparent',
              color: '#1E88E5', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            }}
          >
            Effacer
          </button>
        </div>
      )}

      {/* Tableau */}
      <div style={{
        backgroundColor: '#fff',
        borderRadius: '14px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
        overflow: 'hidden',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f8f9fb' }}>
              <th style={{ padding: '12px 16px', width: '36px' }}>
                <input
                  type="checkbox"
                  checked={users.length > 0 && selected.size >= users.length}
                  onChange={toggleSelectPage}
                  style={{ cursor: 'pointer' }}
                  title="Sélectionner la page"
                />
              </th>
              {['Utilisateur', 'Pays', 'Inscrit le', 'Paiements', 'Suspect', 'Actions'].map((label) => (
                <th key={label} style={{
                  padding: '12px 16px', textAlign: 'left',
                  fontSize: '12px', fontWeight: '600', color: '#888',
                  textTransform: 'uppercase', letterSpacing: '0.4px',
                  borderBottom: '1px solid #f0f0f0',
                  whiteSpace: 'nowrap',
                }}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: '48px', textAlign: 'center', color: '#aaa' }}>
                  Chargement...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '48px', textAlign: 'center', color: '#aaa' }}>
                  Aucun compte trouvé
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr
                  key={u.id}
                  style={{ borderBottom: '1px solid #f5f5f5', transition: 'background 0.1s' }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fafbfc' }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
                >
                  {/* Checkbox */}
                  <td style={{ padding: '14px 16px' }}>
                    <input
                      type="checkbox"
                      checked={selected.has(u.id)}
                      onChange={() => toggleSelect(u.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>

                  {/* Utilisateur */}
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: 34, height: 34, borderRadius: '50%',
                        backgroundColor: '#1E88E520',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '13px', fontWeight: '700', color: '#1E88E5', flexShrink: 0,
                      }}>
                        {(u.name || 'U')[0].toUpperCase()}
                      </div>
                      <div>
                        <p style={{ margin: 0, fontWeight: '600', color: '#111', fontSize: '14px' }}>
                          {u.name || '—'}
                        </p>
                        <p style={{ margin: 0, color: '#888', fontSize: '12px' }}>{u.email}</p>
                      </div>
                    </div>
                  </td>

                  {/* Pays */}
                  <td style={{ padding: '14px 16px', color: '#555', whiteSpace: 'nowrap' }}>
                    {u.company_country || u.currency
                      ? <>{u.company_country || '—'}{u.currency && <span style={{ color: '#aaa' }}> ({u.currency})</span>}</>
                      : '—'
                    }
                  </td>

                  {/* Inscrit le */}
                  <td style={{ padding: '14px 16px', color: '#555' }}>
                    {formatDate(u.created_at)}
                  </td>

                  {/* Paiements */}
                  <td style={{ padding: '14px 16px' }}>
                    <PaymentBadge enabled={u.payments_enabled} />
                  </td>

                  {/* Suspect */}
                  <td style={{ padding: '14px 16px' }}>
                    {u.is_suspect
                      ? <SuspectBadge reasons={u.suspect_reasons || []} />
                      : <span style={{ color: '#ccc' }}>—</span>
                    }
                  </td>

                  {/* Action */}
                  <td style={{ padding: '14px 16px' }}>
                    <button
                      onClick={() => setConfirmToggle({
                        open: true,
                        userId: u.id,
                        userName: u.name || u.email,
                        currentValue: u.payments_enabled,
                      })}
                      style={{
                        padding: '6px 14px',
                        backgroundColor: u.payments_enabled ? '#FFEBEE' : '#E8F5E9',
                        color: u.payments_enabled ? '#FF1744' : '#43A047',
                        border: 'none',
                        borderRadius: '20px',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {u.payments_enabled ? 'Désactiver' : 'Activer'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {meta.last_page > 1 && (
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '16px 20px',
            borderTop: '1px solid #f0f0f0',
            flexWrap: 'wrap', gap: '12px',
          }}>
            {/* Infos & Aller à la page */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', color: '#888' }}>
                Page {meta.current_page} / {meta.last_page} — {meta.total} comptes
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13px', color: '#666' }}>Aller à :</span>
                <select
                  value={page}
                  onChange={(e) => setPage(Number(e.target.value))}
                  style={{
                    padding: '4px 8px', borderRadius: '6px',
                    border: '1px solid #d0d0d0', fontSize: '13px',
                    backgroundColor: '#fff', cursor: 'pointer', outline: 'none',
                  }}
                >
                  {Array.from({ length: meta.last_page }, (_, i) => i + 1).map((p) => (
                    <option key={p} value={p}>Page {p}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Boutons numérotés + Précédent / Suivant */}
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                style={{
                  padding: '6px 12px', borderRadius: '8px',
                  border: '1.5px solid #e0e0e0', backgroundColor: '#fff',
                  fontSize: '13px', cursor: page === 1 ? 'not-allowed' : 'pointer',
                  color: page === 1 ? '#ccc' : '#333',
                }}
              >
                ← Précédent
              </button>

              {Array.from({ length: meta.last_page }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === meta.last_page || Math.abs(p - page) <= 2)
                .reduce((acc, p, idx, arr) => {
                  if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...')
                  acc.push(p)
                  return acc
                }, [])
                .map((p, i) =>
                  p === '...' ? (
                    <span key={`ellipsis-${i}`} style={{ fontSize: '13px', color: '#aaa', padding: '0 4px' }}>…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      style={{
                        width: 32, height: 32,
                        borderRadius: '8px',
                        border: '1px solid ' + (p === page ? '#1E88E5' : '#e0e0e0'),
                        backgroundColor: p === page ? '#1E88E5' : '#fff',
                        color: p === page ? '#fff' : '#333',
                        fontSize: '13px', fontWeight: p === page ? '600' : '400',
                        cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      {p}
                    </button>
                  )
                )
              }

              <button
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                disabled={page === meta.last_page}
                style={{
                  padding: '6px 12px', borderRadius: '8px',
                  border: '1.5px solid #e0e0e0', backgroundColor: '#fff',
                  fontSize: '13px', cursor: page === meta.last_page ? 'not-allowed' : 'pointer',
                  color: page === meta.last_page ? '#ccc' : '#333',
                }}
              >
                Suivant →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modale confirmation toggle individuel ──────────────────────────── */}
      {confirmToggle.open && (
        <div style={{
          position: 'fixed', inset: 0,
          backgroundColor: 'rgba(0,0,0,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 10000,
        }}>
          <div style={{
            backgroundColor: '#fff', borderRadius: '16px',
            padding: '32px', maxWidth: '420px', width: '90%',
            boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
          }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: '700', color: '#111' }}>
              Confirmer la modification
            </h3>
            <p style={{ margin: '0 0 24px', fontSize: '14px', color: '#555', lineHeight: '1.5' }}>
              Passer{' '}
              <strong>{confirmToggle.userName}</strong>{' '}
              à{' '}
              <strong style={{ color: confirmToggle.currentValue ? '#FF1744' : '#43A047' }}>
                {confirmToggle.currentValue ? 'Désactivé' : 'Activé'}
              </strong>
              {' '}?
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setConfirmToggle({ open: false, userId: null, userName: '', currentValue: false })}
                style={{
                  padding: '10px 20px', borderRadius: '10px',
                  border: '1.5px solid #e0e0e0', backgroundColor: '#fff',
                  fontSize: '14px', cursor: 'pointer', color: '#333',
                }}
              >
                Annuler
              </button>
              <button
                onClick={handleToggleConfirm}
                style={{
                  padding: '10px 20px', borderRadius: '10px',
                  border: 'none', backgroundColor: '#1E88E5', color: '#fff',
                  fontSize: '14px', fontWeight: '600', cursor: 'pointer',
                }}
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modale confirmation bulk ────────────────────────────────────────── */}
      {bulkConfirm.open && (
        <div style={{
          position: 'fixed', inset: 0,
          backgroundColor: 'rgba(0,0,0,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 10000,
        }}>
          <div style={{
            backgroundColor: '#fff', borderRadius: '16px',
            padding: '32px', maxWidth: '420px', width: '90%',
            boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
          }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: '700', color: '#111' }}>
              Action groupée
            </h3>
            <p style={{ margin: '0 0 24px', fontSize: '14px', color: '#555', lineHeight: '1.5' }}>
              Passer{' '}
              <strong>{selected.size} compte(s)</strong>{' '}
              à{' '}
              <strong style={{ color: bulkConfirm.value ? '#43A047' : '#FF1744' }}>
                {bulkConfirm.value ? 'Activé' : 'Désactivé'}
              </strong>
              {' '}?
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setBulkConfirm({ open: false, value: false })}
                style={{
                  padding: '10px 20px', borderRadius: '10px',
                  border: '1.5px solid #e0e0e0', backgroundColor: '#fff',
                  fontSize: '14px', cursor: 'pointer', color: '#333',
                }}
              >
                Annuler
              </button>
              <button
                onClick={handleBulkConfirm}
                style={{
                  padding: '10px 20px', borderRadius: '10px',
                  border: 'none', backgroundColor: '#1E88E5', color: '#fff',
                  fontSize: '14px', fontWeight: '600', cursor: 'pointer',
                }}
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
