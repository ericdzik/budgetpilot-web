import { Package, Wrench } from 'lucide-react'
import { PRODUCT_ICONS, tint } from './productIcons'

const PRIMARY = '#1E88E5'

/**
 * Image d'un produit : la photo s'il en a une (produits existants), sinon l'icône choisie,
 * sinon l'icône par défaut (colis pour un produit, clé pour un service).
 */
export default function ProductThumb({ product, size = 40, radius = 10 }) {
  const Icon = PRODUCT_ICONS[product.icon]
  const color = product.icon_color || PRIMARY
  const Fallback = product.track_stock === false ? Wrench : Package
  const glyph = Math.round(size * 0.46)
  return (
    <div style={{ width: size, height: size, borderRadius: radius, background: Icon ? tint(color) : '#E3F2FD', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
      {product.photo_url
        ? <img src={product.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : Icon ? <Icon size={glyph} color={color} /> : <Fallback size={glyph} color={PRIMARY} />}
    </div>
  )
}
