/** État d'un produit dans le stock, avec ses couleurs : partagé par la liste et la fiche produit. */
export const STATUS = {
  ok: { label: 'En stock', color: '#2E7D32', tint: '#E8F5E9' },
  low: { label: 'Stock faible', color: '#E65100', tint: '#FFF3E0' },
  out: { label: 'Rupture', color: '#C62828', tint: '#FFEBEE' },
  untracked: { label: 'Non suivi', color: '#607D8B', tint: '#ECEFF1' },
  archived: { label: 'Archivé', color: '#607D8B', tint: '#ECEFF1' },
}

export default function stockStatus(product) {
  if (product.is_archived) return STATUS.archived
  if (!product.track_stock) return STATUS.untracked
  if (product.is_out_of_stock) return STATUS.out
  if (product.is_low_stock) return STATUS.low
  return STATUS.ok
}
