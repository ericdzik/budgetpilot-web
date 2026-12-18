import { useEffect, useRef, useState } from 'react'
import { Package, Search, X } from 'lucide-react'
import { productService, fmtQty, fmtMoney, unitFor } from '../../services/productService'
import useCan from '../../hooks/useCan'

const PRIMARY = '#1E88E5'

/**
 * Choisir un produit du catalogue pour une ligne de devis ou de facture.
 * `onPick(product)` remplit la ligne (description, unité, prix). La ligne libre reste possible :
 * ce sélecteur est une aide, jamais une obligation.
 */
export default function ProductPicker({ onPick, linked, onUnlink, purchase = false, canUnlink = true }) {
  const can = useCan()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)   // null = pas encore chargé
  const [loading, setLoading] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const t = setTimeout(async () => {
      setLoading(true)
      setFailed(false)
      try {
        // Pour un achat, seuls les produits suivis en stock ont un sens
        const res = await productService.list({ q: q || undefined, per_page: purchase ? 50 : 8 })
        const list = res.data.data || []
        setResults(purchase ? list.filter((p) => p.track_stock) : list)
      } catch (e) {
        // 404 : serveur sans gestion de stock. Toute autre panne est passagère : on l'affiche, le bouton reste
        if (e.response?.status === 404) { setUnavailable(true); setOpen(false) }
        else { setFailed(true); setResults(null) }
      }
      finally { setLoading(false) }
    }, 200)
    return () => clearTimeout(t)
  }, [q, open, purchase])

  useEffect(() => {
    if (!open) return
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const note = { padding: 14, margin: 0, fontSize: 15, color: '#999', textAlign: 'center' }

  // Serveur sans gestion de stock, ou profil sans accès au catalogue : on n'affiche rien
  if (unavailable || !can('products.view')) return null

  return (
    <div ref={box} style={{ position: 'relative', marginTop: 6 }}>
      {linked ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: '#E3F2FD', borderRadius: 8, fontSize: 14, color: '#1565C0' }}>
          <Package size={13} />
          <span style={{ flex: 1 }}>
            {purchase ? 'Entre en stock' : 'Produit du catalogue'}{linked.name ? ` : ${linked.name}` : ''}
            {linked.track_stock && linked.stock_quantity != null && <> — stock : <b>{fmtQty(linked.stock_quantity)}</b> {unitFor(linked.stock_quantity, linked.unit)}</>}
          </span>
          {canUnlink && (
            <button type="button" onClick={onUnlink} title="Retirer le lien avec le produit"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#1565C0', display: 'flex', padding: 0 }}><X size={14} /></button>
          )}
        </div>
      ) : (
        <button type="button" onClick={() => setOpen((o) => !o)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: PRIMARY, fontSize: 14, fontWeight: 600, cursor: 'pointer', padding: 0 }}>
          <Package size={13} /> {purchase ? 'Ajouter au stock : choisir un produit' : 'Choisir un produit du catalogue'}
        </button>
      )}

      {open && (
        <div style={{ position: 'absolute', zIndex: 40, top: '100%', left: 0, width: 380, maxWidth: '90vw', marginTop: 6, background: '#fff', borderRadius: 12, boxShadow: '0 8px 28px rgba(0,0,0,0.18)', overflow: 'hidden' }}>
          <div style={{ position: 'relative', padding: 8, borderBottom: '1px solid #f0f0f0' }}>
            <Search size={14} color="#aaa" style={{ position: 'absolute', left: 18, top: '50%', transform: 'translateY(-50%)' }} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou référence…"
              style={{ width: '100%', padding: '8px 10px 8px 30px', borderRadius: 8, border: '1px solid #e0e0e0', fontSize: 15, outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div style={{ maxHeight: 260, overflowY: 'auto' }}>
            {failed ? (
              <p style={{ ...note, color: '#E53935' }}>Impossible de charger les produits. Fermez la liste puis réessayez.</p>
            ) : results === null || (loading && results.length === 0) ? (
              <p style={note}>Recherche…</p>
            ) : results.length === 0 ? (
              <p style={note}>Aucun produit trouvé</p>
            ) : results.map((p) => (
              <button key={p.id} type="button" onClick={() => { onPick(p); setOpen(false); setQ('') }}
                style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 10, padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #f6f6f6', cursor: 'pointer', textAlign: 'left' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f4f9ff' }} onMouseLeave={(e) => { e.currentTarget.style.background = 'none' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                  <div style={{ fontSize: 13, color: '#999' }}>{p.reference ? `${p.reference} · ` : ''}{purchase ? (can('stock.see_cost') ? `achat ${fmtMoney(p.purchase_price)} / ` : '') : `${fmtMoney(p.sale_price)} / `}{p.unit}</div>
                </div>
                {p.track_stock && (
                  <span style={{ fontSize: 13, fontWeight: 700, color: p.is_out_of_stock ? '#E53935' : p.is_low_stock ? '#E65100' : '#2E7D32', whiteSpace: 'nowrap' }}>
                    {p.is_out_of_stock ? 'Rupture' : `${fmtQty(p.stock_quantity)} ${unitFor(p.stock_quantity, p.unit)}`}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
