import api from '../config/api'

/** Catalogue de produits (gestion de stock) : voir ProductController côté serveur. */

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } }

/** Données du formulaire → FormData (la photo ne peut partir qu'en multipart). */
function toFormData(data) {
  const form = new FormData()
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined) return
    if (value === null) form.append(key, '')
    else if (typeof value === 'boolean') form.append(key, value ? '1' : '0')
    else form.append(key, value)
  })
  return form
}

export const productService = {
  list: (params = {}) => api.get('/products', { params }),

  get: (id) => api.get(`/products/${id}`),

  // Synthèse du catalogue actif : valeur du stock, ruptures et stocks faibles
  summary: () => api.get('/products/summary'),

  // Historique de toute l'entreprise : product_id, type, user_id, from, to, page
  history: (params = {}) => api.get('/stock/movements', { params }),

  movements: (id, params = {}) => api.get(`/products/${id}/movements`, { params }),

  // { type: 'in' | 'out' | 'adjustment', quantity | counted_quantity, reason, unit_cost, note }
  addMovement: (id, data) => api.post(`/products/${id}/movements`, data),

  create: (data) => api.post('/products', toFormData(data), multipart),

  // POST (et non PATCH) : Laravel ne lit pas un formulaire multipart envoyé en PATCH
  update: (id, data) => api.post(`/products/${id}`, toFormData(data), multipart),

  archive: (id) => api.post(`/products/${id}/archive`),

  restore: (id) => api.post(`/products/${id}/restore`),

  remove: (id) => api.delete(`/products/${id}`),

  categories: () => api.get('/product-categories'),

  createCategory: (name) => api.post('/product-categories', { name }),

  updateCategory: (id, name) => api.put(`/product-categories/${id}`, { name }),

  removeCategory: (id) => api.delete(`/product-categories/${id}`),
}

export const STOCK_UNITS = ['pièce', 'kg', 'g', 'litre', 'ml', 'mètre', 'carton', 'sac', 'boîte', 'paquet', 'lot', 'heure', 'jour', 'forfait']

/** Motifs proposés à l'enregistrement d'un mouvement : [code serveur, libellé]. */
export const STOCK_REASONS = {
  in: [['purchase', 'Achat'], ['return', 'Retour client'], ['opening', 'Stock de départ'], ['other', 'Autre']],
  out: [['sale', 'Vente'], ['loss', 'Perte'], ['breakage', 'Casse'], ['internal', 'Usage interne'], ['other', 'Autre']],
}

/** Libellé d'un mouvement : son motif, ou son type à défaut. « count » et « reversal » ne se choisissent pas. */
export function movementLabel({ type, reason }) {
  const found = [...STOCK_REASONS.in, ...STOCK_REASONS.out, ['count', 'Inventaire'], ['reversal', 'Annulation']].find(([code]) => code === reason)
  if (found) return found[1]
  return type === 'in' ? 'Entrée' : type === 'out' ? 'Sortie' : 'Ajustement'
}

/** Saisie « 2,5 » ou « 1 200 » → nombre ; null si vide ou illisible. */
export function parseNumber(value) {
  const text = String(value ?? '').replace(/\s/g, '').replace(',', '.')
  if (text === '') return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

/** Quantité lisible : 12, 2,5, 0,125 (jusqu'à 3 décimales, sans zéros inutiles). */
export function fmtQty(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0'
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 3 })
}

/** Montant avec séparateur de milliers « . » comme ailleurs dans l'app. */
export function fmtMoney(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0'
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replace(/\s/g, '.')
}

/** Message d'erreur lisible renvoyé par le serveur (validation, limite d'offre, droits). */
export function apiError(err, fallback = 'Une erreur est survenue') {
  const data = err?.response?.data
  const first = data?.errors ? Object.values(data.errors).flat()[0] : null
  return first || data?.message || fallback
}

/** Unités proposées par le formulaire des documents (le serveur en accepte quelques autres, mais l'écran n'en montre que celles-ci). */
const DOCUMENT_UNITS = ['unité', 'g', 'kg', 'T', 'ml', 'L', 'm', 'km', 'cm', 'm²', 'm³', '°C', 'h']
const UNIT_TO_DOCUMENT = { litre: 'L', mètre: 'm', heure: 'h', pièce: 'unité', pc: 'unité' }

/** Unité d'un produit → unité d'une ligne de document (« unité » à défaut : carton, sac, lot, forfait…). */
export function documentUnit(unit) {
  if (DOCUMENT_UNITS.includes(unit)) return unit
  return UNIT_TO_DOCUMENT[unit] || 'unité'
}
