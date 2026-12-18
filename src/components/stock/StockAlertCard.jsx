import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Package } from 'lucide-react'
import { productService } from '../../services/productService'
import { useActiveCompany } from '../../store/companyStore'
import useCan from '../../hooks/useCan'
import useCurrencyStore, { formatAmountOnly } from '../../store/currencyStore'
import { STATUS } from './stockStatus'

/** Carte « Stock » de l'accueil : valeur du stock et jauge des produits en stock, faibles et en rupture (chaque segment ouvre la liste filtrée). */
export default function StockAlertCard() {
  const can = useCan()
  const companyId = useActiveCompany()?.id
  const allowed = can('products.view')
  const activeCurrency = useCurrencyStore((st) => st.activeCurrency)
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!allowed) return
    let current = true
    productService.summary()
      .then((res) => { if (current) setData({ companyId, ...res.data }) })
      .catch(() => {}) // le tableau de bord ne dépend pas de cette carte
    return () => { current = false }
  }, [companyId, allowed])

  // Les chiffres d'une autre entreprise ne s'affichent jamais ; rien tant que le catalogue est vide
  if (!allowed || !data || data.companyId !== companyId || !data.products_count) return null
  const ok = data.ok_stock_count || 0
  const low = data.low_stock_count || 0
  const out = data.out_of_stock_count || 0
  const tracked = ok + low + out

  // Un segment de la jauge ouvre la liste filtrée correspondante
  const segments = [
    [ok, STATUS.ok, '/stock', 'en stock'],
    [low, STATUS.low, '/stock?filter=low', low > 1 ? 'faibles' : 'faible'],
    [out, STATUS.out, '/stock?filter=out', out > 1 ? 'ruptures' : 'rupture'],
  ].filter(([n]) => n > 0)

  return (
    <div style={{ background: '#fff', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 16, overflow: 'hidden' }}>
      <Link to="/stock" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px 6px', textDecoration: 'none' }}>
        <span style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: '#666' }}>
            <Package size={16} color="#1E88E5" aria-hidden="true" /> {can('stock.see_cost') ? 'Valeur du stock' : 'Stock'}
          </span>
          {can('stock.see_cost') && (
          <span style={{ display: 'block', marginTop: 4, fontSize: 28, fontWeight: 800, color: '#000', overflowWrap: 'anywhere' }}>
            {formatAmountOnly(data.stock_value, activeCurrency)} <span style={{ fontSize: 14, fontWeight: 500, color: '#666' }}>{activeCurrency}</span>
          </span>
          )}
        </span>
        <ChevronRight size={20} color="#1E88E5" style={{ flexShrink: 0 }} />
      </Link>
      {tracked > 0 ? (
        <div style={{ padding: '0 18px 16px' }}>
          <div style={{ display: 'flex', gap: 2 }}>
            {segments.map(([n, st, to, label]) => (
              <Link key={to} to={to} aria-label={`${n} ${label}`} style={{ flex: n, padding: '8px 0', display: 'block' }}>
                <span style={{ display: 'block', height: 8, borderRadius: 4, background: st.color }} />
              </Link>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 16px', marginTop: 2, fontSize: 13, color: '#555' }}>
            {segments.map(([n, st, , label]) => (
              <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: st.color, flexShrink: 0 }} />{n} {label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ padding: '0 18px 16px', fontSize: 13, color: '#555', textAlign: 'center' }}>{data.products_count} produit{data.products_count > 1 ? 's' : ''}</div>
      )}
    </div>
  )
}
