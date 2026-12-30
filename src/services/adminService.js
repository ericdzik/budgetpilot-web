import api from '../config/api'

// Helper — injecte le token admin dans chaque requête admin
const adminHeaders = () => {
  try {
    const stored = JSON.parse(localStorage.getItem('admin-auth-storage') || '{}')
    const token  = stored?.state?.adminToken
    return token ? { headers: { Authorization: `Bearer ${token}` } } : {}
  } catch (_) {
    return {}
  }
}

export const adminService = {
  // ── Auth ──────────────────────────────────────────────────────────────────
  login:  (email, password) => api.post('/admin/auth/login', { email, password }),
  logout: ()                => api.post('/admin/auth/logout', {}, adminHeaders()),
  me:     ()                => api.get('/admin/auth/me', adminHeaders()),

  // ── Dashboard ─────────────────────────────────────────────────────────────
  getDashboard: () => api.get('/admin/dashboard', adminHeaders()),

  // ── Suivi des produits créés (compte dev) ─────────────────────────────────
  getProductsTracker: (params = {}) => api.get('/admin/products-tracker', { ...adminHeaders(), params }),

  // ── Utilisateurs ──────────────────────────────────────────────────────────
  getUsers: (params = {}) => api.get('/admin/users', { ...adminHeaders(), params }),
  exportUsers: (params = {}) => api.get('/admin/users/export', { ...adminHeaders(), params, responseType: 'blob' }),
  getUserDetail: (id)     => api.get(`/admin/users/${id}`, adminHeaders()),
  updateUser: (id, data)  => api.patch(`/admin/users/${id}`, data, adminHeaders()),
  addSupportNote: (id, data) => api.post(`/admin/users/${id}/notes`, data, adminHeaders()),
  deleteSupportNote: (id, noteId) => api.delete(`/admin/users/${id}/notes/${noteId}`, adminHeaders()),

  // ── Parrainage ────────────────────────────────────────────────────────────
  getReferrals:      (params = {}) => api.get('/admin/referrals', { ...adminHeaders(), params }),
  getReferrerDetail: (id, params = {}) => api.get(`/admin/referrals/${id}`, { ...adminHeaders(), params }),
  addVersement:      (id, data)    => api.post(`/admin/referrals/${id}/versement`, data, adminHeaders()),

  // ── Bannières ─────────────────────────────────────────────────────────────
  getBanners:        ()            => api.get('/banners', adminHeaders()),
  updateBanner:      (slot, formData) => api.post(`/admin/banners/${slot}`, formData, {
    ...adminHeaders(),
    headers: { ...adminHeaders().headers, 'Content-Type': 'multipart/form-data' },
  }),
  deleteBannerImage: (slot)        => api.delete(`/admin/banners/${slot}/image`, adminHeaders()),

  // ── Rapport d'activité Excel (compte dev uniquement) ──────────────────────
  getMonthlyReport: (params) => api.get('/admin/reports/monthly', { ...adminHeaders(), params, responseType: 'blob' }),

  // ── Activation manuelle des abonnements (compte dev uniquement) ───────────
  lookupAccount:        (q)    => api.get('/admin/subscriptions/lookup', { ...adminHeaders(), params: { q } }),
  previewActivation:    (data) => api.post('/admin/subscriptions/preview', data, adminHeaders()),
  activateSubscription: (data) => api.post('/admin/subscriptions', data, adminHeaders()),
  getManualActivations: ()     => api.get('/admin/subscriptions/manual', adminHeaders()),

  // ── Notifications push (compte dev uniquement) ────────────────────────────
  getPushCampaigns:  ()       => api.get('/admin/push', adminHeaders()),
  previewPush:       (target) => api.post('/admin/push/preview', target, adminHeaders()),
  sendPush:          (data)   => api.post('/admin/push', data, adminHeaders()),
  cancelPush:        (id)     => api.post(`/admin/push/${id}/cancel`, {}, adminHeaders()),

  // ── Paiements (dev) ───────────────────────────────────────────────────────
  getPaymentsAccess: (params = {}) =>
    api.get('/admin/payments-access', { ...adminHeaders(), params }),

  getPaymentsAccessIds: (params = {}) =>
    api.get('/admin/payments-access/ids', { ...adminHeaders(), params }),

  togglePaymentAccess: (id) =>
    api.patch(`/admin/payments-access/${id}`, {}, adminHeaders()),

  bulkPaymentAccess: (ids, paymentsEnabled) =>
    api.post('/admin/payments-access/bulk', { ids, payments_enabled: paymentsEnabled }, adminHeaders()),
}
