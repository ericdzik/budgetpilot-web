import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { productService } from '../../services/productService'
import { useActiveCompany } from '../../store/companyStore'
import useCan from '../../hooks/useCan'
import { STATUS } from './stockStatus'

/** Carte « Stock faible » de l'accueil : visible seulement s'il y a un produit en rupture ou sous son seuil. */
export default function StockAlertCard() {
  const can = useCan()
  const companyId = useActiveCompany()?.id
  const allowed = can('products.view')
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!allowed) return
    let current = true
    productService.summary()
      .then((res) => { if (current) setData({ companyId, ...res.data }) })
      .catch(() => {}) // le tableau de bord ne dépend pas de cette carte
    return () => { current = false }
  }, [companyId, allowed])

  // Les chiffres d'une autre entreprise ne s'affichent jamais
  if (!allowed || !data || data.companyId !== companyId) return null
  const out = data.out_of_stock_count || 0
  const low = data.low_stock_count || 0
  if (out + low === 0) return null

  const status = out > 0 ? STATUS.out : STATUS.low
  const text = [out > 0 && `${out} en rupture`, low > 0 && `${low} en stock faible`].filter(Boolean).join(' · ')

  return (
    <Link to={`/stock?filter=${out > 0 ? 'out' : 'low'}`}
      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', background: status.tint, borderRadius: 16, textDecoration: 'none' }}>
      <AlertTriangle size={24} color={status.color} style={{ flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 16, fontWeight: 700, color: status.color }}>Stock à surveiller</span>
        <span style={{ display: 'block', fontSize: 14, color: '#222' }}>{text}</span>
      </span>
      <ChevronRight size={20} color={status.color} style={{ flexShrink: 0 }} />
    </Link>
  )
}
