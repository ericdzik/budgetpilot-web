import api from '../config/api'
import { fmtMoney } from './productService'

/** Fournisseurs : voir SupplierController côté serveur. */
export const supplierService = {
  list: (params = {}) => api.get('/suppliers', { params }),
  get: (id) => api.get(`/suppliers/${id}`),
  duplicates: (params) => api.get('/suppliers/duplicates', { params }),
  suggestions: () => api.get('/suppliers/suggestions'),
  create: (data) => api.post('/suppliers', data),
  update: (id, data) => api.put(`/suppliers/${id}`, data),
  archive: (id) => api.post(`/suppliers/${id}/archive`),
  restore: (id) => api.post(`/suppliers/${id}/restore`),
  remove: (id) => api.delete(`/suppliers/${id}`),
}

/** Montant suivi de son code quand ce n'est pas du franc CFA. */
export const supplierMoney = (value, currency) => (!currency || currency === 'XOF' ? fmtMoney(value) : `${fmtMoney(value)} ${currency}`)

export const purchasesLabel = (totals = []) => (totals.length ? totals.map((t) => supplierMoney(t.total, t.currency)).join(' + ') : '0')
