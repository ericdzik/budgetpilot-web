import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import {
  Search, SlidersHorizontal, Pencil, Download, Eye,
  Trash2, ChevronDown, ChevronUp, X, Check, FileText, CircleDollarSign, MoreVertical, Calendar,
} from 'lucide-react'
import api from '../config/api'
import useCelebrationStore from '../store/celebrationStore'
import PdfPreviewModal from '../components/ui/PdfPreviewModal'
import UserBadge from '../components/ui/UserBadge'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { RangeDatePicker } from '../components/ui/PeriodDropdown'
import useCurrencyStore, { formatAmount } from '../store/currencyStore'
import useCan from '../hooks/useCan'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n) {
  if (!n && n !== 0) return '0'
  return Number(n).toLocaleString('fr-FR').replace(/\s/g, '.')
}

function fmtDate(d) {
  if (!d) return '—'
  try {
    return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch { return d }
}

function getMonthKey(dateStr) {
  if (!dateStr) return 'Inconnu'
  const d = new Date(dateStr)
  const months = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']
  return `${months[d.getMonth()]} ${d.getFullYear()}`
}

function statusInfo(item, type) {
  if (type === 'invoices' || type === 'expenses') {
    const s = item.payment_status || item.status
    if (s === 'paid')                              return { label: 'Payée',    color: '#4CAF50', bg: '#E8F5E9' }
    if (s === 'partial' || s === 'partially_paid') return { label: 'En cours', color: '#FF9800', bg: '#FFF3E0' }
    // unpaid, sent, draft, overdue → gris
    return { label: 'Impayée', color: '#9E9E9E', bg: '#F5F5F5' }
  }
  if (type === 'quotes') {
    const s = item.status
    if (s === 'accepted')  return { label: 'Accepté',  color: '#4CAF50', bg: '#E8F5E9' }
    if (s === 'rejected')  return { label: 'Refusé',   color: '#e53935', bg: '#FFEBEE' }
    if (s === 'sent')      return { label: 'Envoyé',   color: '#1E88E5', bg: '#E3F2FD' }
    if (s === 'draft')     return { label: 'Brouillon',color: '#9E9E9E', bg: '#F5F5F5' }
    return { label: 'Devis', color: '#9E9E9E', bg: '#F5F5F5' }
  }
  return null
}

function shortRef(ref) {
  if (!ref) return ''
  // FAC-26-003 → #FC-003 | DEV-26-042 → #DV-042 | EXP-001 → #EXP-001 | REC-001 → #REC-001
  if (ref.startsWith('FAC')) return '#FC-' + ref.split('-').pop()
  if (ref.startsWith('DEV')) return '#DV-' + ref.split('-').pop()
  if (ref.startsWith('EXP')) return '#EXP-' + ref.split('-').pop()
  if (ref.startsWith('REC')) return '#REC-' + ref.split('-').pop()
  return '#' + ref
}

// Élément de menu contextuel
function CtxItem({ icon, label, onClick, color, danger }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px',
        width: '100%', padding: '11px 16px',
        background: hovered ? (danger ? '#fff5f5' : '#f0f7ff') : 'none',
        border: 'none', borderRadius: '10px',
        fontSize: '15px', fontWeight: '500',
        color: color || '#222',
        cursor: 'pointer', textAlign: 'left',
        transition: 'background 0.12s',
      }}
    >
      {/* Icône dans un cercle coloré */}
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        backgroundColor: danger ? '#ffebee' : '#e8f4ff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {icon}
      </div>
      {label}
    </button>
  )
}

// Produits remis en stock, en clair : « Eau minérale : +24 pièce »
const formatRestocked = (lines) => lines.map((l) => `${l.name} : +${Number(l.quantity).toLocaleString('fr-FR')}${l.unit ? ' ' + l.unit : ''}`)

// ─── Composant carte item ─────────────────────────────────────────────────────

function HistoryCard({ item, type, onRefresh, onSilentRefresh, onDeleted }) {
  const can = useCan()
  const showMilestones = useCelebrationStore((s) => s.showMilestones)
  const navigate = useNavigate()
  const { activeCurrency } = useCurrencyStore()
  const [expanded, setExpanded] = useState(false)
  const [detail, setDetail]     = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [pdfPreview, setPdfPreview] = useState(null)
  const [showDownloadMenu, setShowDownloadMenu] = useState(false)
  const [showContextMenu, setShowContextMenu] = useState(false)

  // Dialog de confirmation custom
  const [confirmDialog, setConfirmDialog] = useState(null) // { title, message, icon, confirmLabel, confirmColor, onConfirm }

  // Paiement rapide
  const [payDate, setPayDate]     = useState(new Date().toISOString().split('T')[0])
  const [payAmount, setPayAmount] = useState('')
  const [addingPay, setAddingPay] = useState(false)
  const [deletingPay, setDeletingPay] = useState(null)

  const status = statusInfo(item, type)

  const loadDetail = async () => {
    if (detail) return
    setLoadingDetail(true)
    try {
      let res
      if (type === 'invoices' || type === 'quotes') {
        res = await api.get(`/documents/${item.id}`)
        setDetail(res.data)
      } else if (type === 'expenses') {
        res = await api.get(`/expenses/${item.id}`)
        setDetail(res.data.expense || res.data)
      } else {
        res = await api.get(`/revenues/${item.id}`)
        setDetail(res.data.revenue || res.data)
      }
    } catch { toast.error('Impossible de charger le détail') }
    finally { setLoadingDetail(false) }
  }

  const toggle = () => {
    if (!expanded) {
      setDetail(null)
      setLoadingDetail(true)
      // On force le rechargement en utilisant une ref pour éviter le stale closure
      const endpoint = type === 'invoices' || type === 'quotes'
        ? `/documents/${item.id}`
        : type === 'expenses'
          ? `/expenses/${item.id}`
          : `/revenues/${item.id}`
      api.get(endpoint)
        .then(res => {
          if (type === 'invoices' || type === 'quotes') {
            setDetail(res.data)
          } else if (type === 'expenses') {
            setDetail(res.data.expense || res.data)
          } else {
            setDetail(res.data.revenue || res.data)
          }
        })
        .catch(() => toast.error('Impossible de charger le détail'))
        .finally(() => setLoadingDetail(false))
    }
    setExpanded(v => !v)
  }

  const handleDelete = async () => {
    const isInvoice = type === 'invoices'
    let restocked = []
    if (isInvoice) {
      try { restocked = (await api.get(`/documents/${item.id}/stock-impact`)).data.restocked || [] } catch { restocked = [] }
    }
    const lines = formatRestocked(restocked)
    setConfirmDialog({
      title: 'Supprimer cet élément ?',
      message: lines.length ? (
        <>
          <div>Cette action est irréversible.</div>
          <div style={{ marginTop: 12, fontWeight: 600, color: '#333' }}>Le stock sera mis à jour : les produits de cette facture seront remis en stock.</div>
          <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0 0', fontSize: 17, color: '#333' }}>
            {lines.map((l) => <li key={l} style={{ padding: '4px 0' }}>{l}</li>)}
          </ul>
        </>
      ) : 'Cette action est irréversible.',
      icon: lines.length ? 'warning' : 'delete',
      confirmLabel: 'Supprimer',
      confirmColor: '#1E88E5',
      onConfirm: async () => {
        setConfirmDialog(null)
        try {
          let back = []
          if (type === 'invoices' || type === 'quotes') back = (await api.delete(`/documents/${item.id}`)).data?.restocked || []
          else if (type === 'expenses') await api.delete(`/expenses/${item.id}`)
          else await api.delete(`/revenues/${item.id}`)
          onRefresh()
          // La carte disparaît avec la liste : la confirmation est affichée par la page
          if (isInvoice) onDeleted?.(back)
          else toast.success('Supprimé')
        } catch (err) { toast.error(err.response?.data?.message || 'Erreur lors de la suppression') }
      }
    })
  }

  // Recharger le détail sans fermer la carte
  const reloadDetail = async () => {
    setLoadingDetail(true)
    try {
      let res
      if (type === 'invoices' || type === 'quotes') {
        res = await api.get(`/documents/${item.id}`)
        setDetail(res.data)
      } else if (type === 'expenses') {
        res = await api.get(`/expenses/${item.id}`)
        setDetail(res.data.expense || res.data)
      } else {
        res = await api.get(`/revenues/${item.id}`)
        setDetail(res.data.revenue || res.data)
      }
    } catch { toast.error('Impossible de recharger le détail') }
    finally { setLoadingDetail(false) }
  }

  const handleAddPayment = async () => {
    const amount = parseFloat(payAmount)
    if (!amount || amount <= 0) return toast.error('Montant invalide')
    setAddingPay(true)
    try {
      const endpoint = type === 'expenses'
        ? `/expenses/${item.id}/payments`
        : `/documents/${item.id}/payments`
      await api.post(endpoint, { amount, payment_date: payDate, payment_method: 'cash' })
      toast.success('Paiement ajouté')
      setPayAmount('')
      await reloadDetail() // Recharge sans fermer la carte
      onSilentRefresh?.() // Met à jour la liste (statut, montants) sans fermer la carte
    } catch { toast.error('Erreur lors de l\'ajout du paiement') }
    finally { setAddingPay(false) }
  }

  const handleDeletePayment = async (payId) => {
    setDeletingPay(payId)
    try {
      const endpoint = type === 'expenses'
        ? `/expenses/${item.id}/payments/${payId}`
        : `/documents/${item.id}/payments/${payId}`
      await api.delete(endpoint)
      toast.success('Paiement supprimé')
      await reloadDetail() // Recharge sans fermer la carte
      onSilentRefresh?.() // Met à jour la liste (statut, montants) sans fermer la carte
    } catch { toast.error('Erreur') }
    finally { setDeletingPay(null) }
  }

  const handleConvertToInvoice = async () => {
    setConfirmDialog({
      title: 'Convertir en facture ?',
      message: 'Ce devis sera converti en facture.',
      icon: 'warning',
      confirmLabel: 'Convertir',
      confirmColor: '#1E88E5',
      onConfirm: async () => {
        setConfirmDialog(null)
        try {
          const { data } = await api.post(`/documents/${item.id}/convert-to-invoice`)
          toast.success('Devis converti en facture')
          // Célébration « Devis accepté » (et badges gagnés)
          showMilestones(data?.milestones)
          onRefresh()
        } catch (err) { toast.error(err.response?.data?.message || 'Erreur lors de la conversion') }
      }
    })
  }

  const handleDuplicate = async () => {
    try {
      await api.post(`/documents/${item.id}/duplicate`)
      toast.success('Document dupliqué')
      onRefresh()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur lors de la duplication') }
  }

  const handleMarkAsUnpaid = async () => {
    setConfirmDialog({
      title: 'Marquer comme non payée ?',
      message: 'Tous les paiements enregistrés seront supprimés.',
      icon: 'warning',
      confirmLabel: 'Confirmer',
      confirmColor: '#FF9800',
      onConfirm: async () => {
        setConfirmDialog(null)
        try {
          const endpoint = type === 'expenses'
            ? `/expenses/${item.id}/mark-as-unpaid`
            : `/documents/${item.id}/mark-as-unpaid`
          await api.post(endpoint)
          toast.success('Marqué comme non payé')
          setDetail(null)
          onRefresh()
        } catch (err) {
          toast.error(err.response?.data?.message || 'Erreur')
        }
      }
    })
  }

  const handleMarkAsPaid = async () => {
    setConfirmDialog({
      title: 'Marquer comme payée ?',
      message: 'Le statut sera mis à jour immédiatement.',
      icon: 'pay',
      confirmLabel: 'Confirmer',
      confirmColor: '#1E88E5',
      onConfirm: async () => {
        setConfirmDialog(null)
        try {
          const today = new Date().toISOString().split('T')[0]
          if (type === 'expenses') {
            await api.post(`/expenses/${item.id}/mark-as-paid`, {
              payment_method: 'cash', payment_date: today, notes: 'Paiement automatique',
            })
          } else {
            const { data } = await api.post(`/documents/${item.id}/mark-as-paid`, {
              payment_method: 'cash', payment_date: today, notes: 'Paiement automatique',
            })
            showMilestones(data?.data?.milestones)
          }
          toast.success('Marquée comme payée ✓')
          setDetail(null)
          onRefresh()
        } catch (err) {
          toast.error(err.response?.data?.message || 'Erreur lors du marquage')
        }
      }
    })
  }

  const handleDownloadCsv = async () => {
    try {
      const endpoint = type === 'expenses'
        ? `/expenses/${item.id}/csv`
        : `/documents/${item.id}/csv`
      const res = await api.get(endpoint, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `${item.reference_number || item.id}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
    } catch { toast.error('Erreur export CSV') }
  }

  const payments = detail?.payments || []
  const totalPaid = payments.reduce((s, p) => s + parseFloat(p.amount || 0), 0)
  // Pour les dépenses le backend renvoie 'amount', pour les documents 'total_amount'
  const itemTotalAmount = parseFloat(
    detail?.total_amount || detail?.total || detail?.amount ||
    item.total_amount || item.total || item.amount || 0
  )
  const remaining = itemTotalAmount - totalPaid
  const isFullyPaid = remaining <= 0

  // Devise du document — on affiche les montants dans la devise d'origine (logique mobile)
  const docCurrency = item.currency || detail?.currency || item.display_currency || activeCurrency
  const totalPaidConverted = totalPaid
  const remainingConverted = Math.max(0, remaining)

  // Utiliser le statut du détail chargé en priorité (plus à jour que item)
  const currentPaymentStatus = detail?.payment_status ?? item.payment_status
  const showPayments = (type === 'invoices' || (type === 'expenses' && currentPaymentStatus !== 'paid')) && expanded

  return (
    <div style={{
      backgroundColor: '#fff', borderRadius: '12px', marginBottom: '6px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
      overflow: 'visible',
    }}>
      {/* ── Partie toujours visible ── */}
      <div
        onClick={toggle}
        style={{ padding: COL_PADDING, cursor: 'pointer' }}
      >
        {/* Grille : Nom | Référence | Date | Montant | Statut | Actions */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: COL_TEMPLATE,
          alignItems: 'center',
          gap: COL_GAP,
        }}>
          {/* Nom */}
          <span style={{ fontSize: '21px', fontWeight: '700', color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {item.client_name || item.client?.name || item.supplier_name || item.client || item.description || 'Sans nom'}
          </span>

          {/* Référence + Titre */}
          <div>
            <span style={{ fontSize: '17px', fontWeight: '600', color: '#555', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
              {shortRef(item.reference_number)}
            </span>
            {item.title && (
              <span style={{ fontSize: '13px', color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block', marginTop: '2px' }}>
                {item.title}
              </span>
            )}
          </div>

          {/* Date */}
          <span style={{ fontSize: '17px', color: '#888', whiteSpace: 'nowrap' }}>
            {fmtDate(item.issue_date || item.date || item.created_at)}
          </span>

          {/* Montant */}
          <span style={{ fontSize: '19px', fontWeight: '700', color: '#111', whiteSpace: 'nowrap' }}>
            {formatAmount(item.total_amount ?? item.total ?? item.amount, docCurrency)}
          </span>

          {/* Statut */}
          <div>
            {status && type !== 'quotes' && type !== 'receipts' ? (
              <span style={{
                display: 'inline-block',
                minWidth: '90px',
                padding: '5px 8px', borderRadius: '20px',
                fontSize: '15px', fontWeight: '600',
                color: status.color, backgroundColor: status.bg,
                whiteSpace: 'nowrap', textAlign: 'center',
              }}>
                {status.label}
              </span>
            ) : (
              <span />
            )}
          </div>

          {/* Actions — collées à droite */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '2px', marginLeft: 'auto' }}
            onClick={e => e.stopPropagation()}>

            {/* Icônes d'action */}
            {(type === 'invoices' || type === 'quotes') && (
              <>
                <button onClick={() => navigate(`/documents/${item.id}/edit`)}
                  style={iconBtn}><Pencil size={20} color="#888" /></button>
                {/* Icône paiement — uniquement si pas encore payé, factures seulement */}
                {type === 'invoices' && (item.payment_status !== 'paid') && (
                  <button onClick={handleMarkAsPaid} title="Marquer comme payée"
                    style={iconBtn}><CircleDollarSign size={20} color="#4CAF50" /></button>
                )}
                <div style={{ position: 'relative' }}>
                  <button onClick={() => setShowDownloadMenu(v => !v)} style={iconBtn}>
                    <Download size={20} color="#888" />
                  </button>
                  {showDownloadMenu && (
                    <div style={{
                      position: 'absolute', right: 0, top: '100%', zIndex: 100,
                      backgroundColor: '#fff', borderRadius: '10px',
                      boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
                      padding: '6px 0', minWidth: '160px',
                    }}>
                      <button onClick={() => { setPdfPreview({ docId: item.id, clientName: item.client_name }); setShowDownloadMenu(false) }}
                        style={menuItem}>
                        <Download size={15} /> Télécharger .pdf
                      </button>
                      <button onClick={() => { handleDownloadCsv(); setShowDownloadMenu(false) }}
                        style={menuItem}>
                        <FileText size={15} /> Télécharger .csv
                      </button>
                    </div>
                  )}
                </div>
                <button onClick={() => setPdfPreview({ docId: item.id, clientName: item.client_name || item.client?.name })}
                  style={iconBtn}><Eye size={20} color="#888" /></button>
                {can('documents.delete') && <button onClick={handleDelete} style={iconBtn}><Trash2 size={20} color="#888" /></button>}
              </>
            )}
            {(type === 'expenses') && (
              <>
                <button onClick={() => navigate(`/expenses/${item.id}/edit`)}
                  style={iconBtn}><Pencil size={20} color="#888" /></button>
                {/* Icône paiement — uniquement si pas encore payé */}
                {(item.payment_status !== 'paid') && (
                  <button onClick={handleMarkAsPaid} title="Marquer comme payée"
                    style={iconBtn}><CircleDollarSign size={20} color="#4CAF50" /></button>
                )}
                <button onClick={handleDownloadCsv} style={iconBtn}><Download size={20} color="#888" /></button>
                {can('ledger.delete') && <button onClick={handleDelete} style={iconBtn}><Trash2 size={20} color="#888" /></button>}
              </>
            )}
            {type === 'receipts' && (
              <>
                <button onClick={() => navigate(`/revenues/${item.id}/edit`)}
                  style={iconBtn}><Pencil size={20} color="#888" /></button>
                <button onClick={handleDownloadCsv} style={iconBtn}><Download size={20} color="#888" /></button>
                {can('ledger.delete') && <button onClick={handleDelete} style={iconBtn}><Trash2 size={20} color="#888" /></button>}
              </>
            )}

            {/* Bouton 3 points — menu contextuel */}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowContextMenu(v => !v)}
                style={{ ...iconBtn, marginLeft: '4px' }}
              >
                <MoreVertical size={20} color="#888" />
              </button>

              {showContextMenu && (
                <>
                  {/* Overlay fermeture */}
                  <div onClick={() => setShowContextMenu(false)}
                    style={{ position: 'fixed', inset: 0, zIndex: 99 }} />

                  <div style={{
                    position: 'absolute', right: 0, top: '100%', zIndex: 100,
                    backgroundColor: '#fff', borderRadius: '14px',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.14)',
                    padding: '6px', minWidth: '210px',
                  }}>

                    {/* ── Factures ── */}
                    {type === 'invoices' && (<>
                      <CtxItem icon={<Pencil size={16}/>} label="Modifier"
                        onClick={() => { navigate(`/documents/${item.id}/edit`); setShowContextMenu(false) }} />
                      <CtxItem icon={<FileText size={16}/>} label="Dupliquer"
                        onClick={() => { handleDuplicate(); setShowContextMenu(false) }} />
                      {item.payment_status !== 'paid'
                        ? <CtxItem icon={<CircleDollarSign size={16} color="#9E9E9E"/>} label="Marquer comme payée"
                            onClick={() => { handleMarkAsPaid(); setShowContextMenu(false) }} />
                        : <CtxItem icon={<CircleDollarSign size={16} color="#FF9800"/>} label="Marquer comme non payée" color="#FF9800"
                            onClick={() => { handleMarkAsUnpaid(); setShowContextMenu(false) }} />
                      }
                      <CtxItem icon={<Download size={16}/>} label="Télécharger .pdf"
                        onClick={() => { setPdfPreview({ docId: item.id, clientName: item.client_name }); setShowContextMenu(false) }} />
                      <CtxItem icon={<FileText size={16}/>} label="Télécharger .csv"
                        onClick={() => { handleDownloadCsv(); setShowContextMenu(false) }} />
                      <div style={{ borderTop: '1px solid #f0f0f0', margin: '4px 0' }} />
                      <CtxItem icon={<Trash2 size={16} color="#e53935"/>} label="Supprimer" color="#e53935"
                        onClick={() => { handleDelete(); setShowContextMenu(false) }} />
                    </>)}

                    {/* ── Devis ── */}
                    {type === 'quotes' && (<>
                      <CtxItem icon={<Pencil size={16}/>} label="Modifier"
                        onClick={() => { navigate(`/documents/${item.id}/edit`); setShowContextMenu(false) }} />
                      <CtxItem icon={<FileText size={16}/>} label="Dupliquer"
                        onClick={() => { handleDuplicate(); setShowContextMenu(false) }} />
                      <CtxItem icon={<Check size={16} color="#4CAF50"/>} label="Convertir en facture" color="#4CAF50"
                        onClick={() => { handleConvertToInvoice(); setShowContextMenu(false) }} />
                      <CtxItem icon={<Download size={16}/>} label="Télécharger .pdf"
                        onClick={() => { setPdfPreview({ docId: item.id, clientName: item.client_name }); setShowContextMenu(false) }} />
                      <CtxItem icon={<FileText size={16}/>} label="Télécharger .csv"
                        onClick={() => { handleDownloadCsv(); setShowContextMenu(false) }} />
                      <div style={{ borderTop: '1px solid #f0f0f0', margin: '4px 0' }} />
                      <CtxItem icon={<Trash2 size={16} color="#e53935"/>} label="Supprimer" color="#e53935"
                        onClick={() => { handleDelete(); setShowContextMenu(false) }} />
                    </>)}

                    {/* ── Dépenses ── */}
                    {type === 'expenses' && (<>
                      <CtxItem icon={<Pencil size={16}/>} label="Modifier"
                        onClick={() => { navigate(`/expenses/${item.id}/edit`); setShowContextMenu(false) }} />
                      {item.payment_status !== 'paid'
                        ? <CtxItem icon={<CircleDollarSign size={16} color="#9E9E9E"/>} label="Marquer comme payée"
                            onClick={() => { handleMarkAsPaid(); setShowContextMenu(false) }} />
                        : <CtxItem icon={<CircleDollarSign size={16} color="#FF9800"/>} label="Marquer comme non payée" color="#FF9800"
                            onClick={() => { handleMarkAsUnpaid(); setShowContextMenu(false) }} />
                      }
                      <CtxItem icon={<Download size={16}/>} label="Exporter en CSV"
                        onClick={() => { handleDownloadCsv(); setShowContextMenu(false) }} />
                      <div style={{ borderTop: '1px solid #f0f0f0', margin: '4px 0' }} />
                      <CtxItem icon={<Trash2 size={16} color="#e53935"/>} label="Supprimer" color="#e53935"
                        onClick={() => { handleDelete(); setShowContextMenu(false) }} />
                    </>)}

                    {/* ── Recettes ── */}
                    {type === 'receipts' && (<>
                      <CtxItem icon={<Pencil size={16}/>} label="Modifier"
                        onClick={() => { navigate(`/revenues/${item.id}/edit`); setShowContextMenu(false) }} />
                      <CtxItem icon={<Download size={16}/>} label="Exporter en CSV"
                        onClick={() => { handleDownloadCsv(); setShowContextMenu(false) }} />
                      <div style={{ borderTop: '1px solid #f0f0f0', margin: '4px 0' }} />
                      <CtxItem icon={<Trash2 size={16} color="#e53935"/>} label="Supprimer" color="#e53935"
                        onClick={() => { handleDelete(); setShowContextMenu(false) }} />
                    </>)}
                  </div>
                </>
              )}
            </div>

            {/* Voir plus / Voir moins */}
            <span style={{ fontSize: '17px', color: '#111', textDecoration: 'underline', cursor: 'pointer', whiteSpace: 'nowrap', marginLeft: '6px' }}
              onClick={toggle}>
              {expanded ? 'Voir moins' : 'Voir plus'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Détail expandable ── */}
      {expanded && (
        <div style={{ borderTop: '1px dashed #e0e0e0', padding: '20px 28px' }}>
          {loadingDetail ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#888' }}>Chargement...</div>
          ) : detail ? (
            <>
              {/* Section paiements (Factures + Dépenses) */}
              {showPayments && (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ display: 'flex', gap: '40px', alignItems: 'flex-start' }}>

                    {/* Gauche : En-cours de paiement */}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '18px', fontWeight: '600', color: '#333', marginBottom: '10px' }}>
                        En-cours de paiement
                      </div>
                      {payments.length > 0 ? payments.map(p => (
                        <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
                          <span style={{ fontSize: '17px', color: '#666', minWidth: '110px' }}>{fmtDate(p.payment_date)}</span>
                          <span style={{ fontSize: '18px', fontWeight: '700', minWidth: '100px' }}>{formatAmount(parseFloat(p.amount || 0), docCurrency)}</span>
                          {can('payments.delete') && (
<button onClick={() => handleDeletePayment(p.id)} disabled={deletingPay === p.id}
                            style={{ background: 'none', border: '1px solid #e0e0e0', borderRadius: '4px', width: 24, height: 24, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
                            <Trash2 size={14} color="#aaa" />
                          </button>
)}
                        </div>
                      )) : (
                        <div style={{ fontSize: '17px', color: '#bbb' }}>Aucun paiement</div>
                      )}
                    </div>

                    {/* Centre : Ajouter un paiement */}
                    {!isFullyPaid && (
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '18px', fontWeight: '600', color: '#333', marginBottom: '10px' }}>
                          Ajouter un paiement
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: '15px', color: '#aaa', marginBottom: '3px' }}>Date</div>
                            <input type="date" value={payDate} onChange={e => setPayDate(e.target.value)}
                              style={{ padding: '8px 10px', border: '1px solid #e0e0e0', borderRadius: '6px', fontSize: '15px', width: '140px' }} />
                          </div>
                          <div>
                            <div style={{ fontSize: '15px', color: '#aaa', marginBottom: '3px' }}>Montant</div>
                            <input type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)}
                              placeholder="0"
                              style={{ padding: '8px 10px', border: '1px solid #e0e0e0', borderRadius: '6px', fontSize: '15px', width: '120px' }} />
                          </div>
                          <button onClick={handleAddPayment} disabled={addingPay}
                            style={{
                              marginTop: '20px', padding: '10px 24px',
                              backgroundColor: '#1E88E5', color: '#fff',
                              border: 'none', borderRadius: '20px',
                              fontSize: '15px', fontWeight: '600', cursor: 'pointer',
                            }}>
                            {addingPay ? '...' : 'Valider'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Droite : Montant perçu / restant */}
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '32px', marginBottom: '8px' }}>
                        <span style={{ fontSize: '17px', color: '#555' }}>Montant perçu</span>
                        <span style={{ fontSize: '18px', fontWeight: '700' }}>{formatAmount(totalPaidConverted, docCurrency)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '32px' }}>
                        <span style={{ fontSize: '17px', color: '#555' }}>Montant restant</span>
                        <span style={{ fontSize: '18px', fontWeight: '700', color: remaining > 0 ? '#333' : '#4CAF50' }}>
                          {formatAmount(remainingConverted, docCurrency)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Description */}
              {detail.notes && (
                <div style={{
                  display: 'flex', gap: '16px', padding: '14px 18px',
                  border: '1px solid #e8e8e8', borderRadius: '8px', marginBottom: '14px',
                }}>
                  <span style={{ fontSize: '17px', fontWeight: '700', color: '#333', flexShrink: 0 }}>Description</span>
                  <span style={{ fontSize: '17px', color: '#555', lineHeight: 1.5 }}>{detail.notes}</span>
                </div>
              )}

              {/* Totaux en bas */}
              <div style={{
                display: 'flex', justifyContent: 'flex-end', alignItems: 'baseline',
                gap: '24px', flexWrap: 'wrap', paddingTop: '10px',
                borderTop: detail.notes ? 'none' : '1px solid #f0f0f0',
              }}>
                {(() => {
                  // Calculer le sous-total depuis les items (montants bruts en devise de saisie)
                  const itemsSubtotal = (detail.items || []).reduce((acc, it) => {
                    const total = Number(it.total_price ?? it.total ?? (it.quantity * it.unit_price) ?? 0)
                    return acc + total
                  }, 0)

                  const discountPct = Number(detail.discount_percent || 0)
                  const discountAmt = discountPct > 0 ? itemsSubtotal * discountPct / 100 : 0
                  const afterDiscount = itemsSubtotal - discountAmt

                  const taxAmt = Number(detail.tax_amount || 0)
                  const total = Number(itemTotalAmount)

                  // Montants bruts de saisie (devise du document) — pas de conversion
                  const itemsSubtotalConverted = itemsSubtotal
                  const discountAmtConverted = discountAmt
                  const taxAmtConverted = taxAmt

                  return (
                    <>
                      {itemsSubtotal > 0 && (
                        <span style={{ fontSize: '17px', color: '#555' }}>
                          Sous-Total <strong style={{ fontSize: '19px', color: '#111', marginLeft: '6px' }}>
                            {formatAmount(itemsSubtotalConverted, docCurrency)}
                          </strong>
                        </span>
                      )}
                      {discountPct > 0 && (
                        <span style={{ fontSize: '17px', color: '#888' }}>
                          Remise ({discountPct.toFixed(2)}%)
                          <strong style={{ fontSize: '19px', color: '#111', marginLeft: '6px' }}>
                            {formatAmount(discountAmtConverted, docCurrency)}
                          </strong>
                        </span>
                      )}
                      {taxAmt > 0 && (
                        <span style={{ fontSize: '17px', color: '#888' }}>
                          Taxe
                          <strong style={{ fontSize: '19px', color: '#111', marginLeft: '6px' }}>
                            {formatAmount(taxAmtConverted, docCurrency)}
                          </strong>
                        </span>
                      )}
                      <span style={{ fontSize: '18px', color: '#333', fontWeight: '600' }}>
                        Total
                        <strong style={{ fontSize: '28px', color: '#111', marginLeft: '8px' }}>
                          {formatAmount(total, docCurrency)}
                        </strong>
                      </span>
                    </>
                  )
                })()}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Modal PDF */}
      {pdfPreview && (
        <PdfPreviewModal
          docId={pdfPreview.docId}
          clientName={pdfPreview.clientName}
          onClose={() => setPdfPreview(null)}
        />
      )}

      {/* Dialog de confirmation custom */}
      {confirmDialog && (
        <ConfirmDialog
          open={true}
          title={confirmDialog.title}
          message={confirmDialog.message}
          icon={confirmDialog.icon}
          confirmLabel={confirmDialog.confirmLabel}
          confirmColor={confirmDialog.confirmColor}
          cancelLabel={confirmDialog.cancelLabel}
          hideCancel={confirmDialog.hideCancel}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
    </div>
  )
}

// Styles partagés
const iconBtn = {
  background: 'none', border: 'none', cursor: 'pointer',
  padding: '8px', borderRadius: '8px', display: 'flex', alignItems: 'center',
}
const menuItem = {
  display: 'flex', alignItems: 'center', gap: '8px',
  width: '100%', padding: '8px 16px', background: 'none', border: 'none',
  cursor: 'pointer', fontSize: '13px', color: '#333', textAlign: 'left',
}

// Colonnes identiques header + cartes : Nom | Référence | Date | Montant | Statut | Actions
const COL_TEMPLATE = '1fr 180px 160px 170px 120px 1fr'
const COL_GAP = '20px'
const COL_PADDING = '16px 20px'

// ─── Page principale ──────────────────────────────────────────────────────────

const TABS = [
  { key: 'invoices', label: 'Factures' },
  { key: 'quotes',   label: 'Devis' },
  { key: 'expenses', label: 'Dépenses' },
  { key: 'receipts', label: 'Recettes' },
]

const MONTHS = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sept','Oct','Nov','Déc']

export default function HistoryPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const can = useCan()
  const [deletedInvoice, setDeletedInvoice] = useState(null) // produits remis en stock par la facture supprimée
  const initialTab    = searchParams.get('tab')    || 'invoices'
  const initialFilter = searchParams.get('filter') || 'all'
  const clientIdFilter = searchParams.get('client_id') || null

  const { activeCurrency } = useCurrencyStore()
  const [activeTab, setActiveTab]           = useState(initialTab)
  const [items, setItems]                   = useState([])
  const [loading, setLoading]               = useState(true)
  const [search, setSearch]                 = useState('')
  const [filterStatus, setFilterStatus]     = useState(initialFilter)
  const [filterOpen, setFilterOpen]         = useState(false)
  const [filterView, setFilterView]         = useState('list') // 'list' | 'calendar'
  const [customStart, setCustomStart]       = useState(null)   // Date | null
  const [customEnd, setCustomEnd]           = useState(null)   // Date | null
  const [localStart, setLocalStart]         = useState(null)   // Date | null
  const [localEnd, setLocalEnd]             = useState(null)

  // silent = true : met la liste à jour sans l'écran de chargement (les cartes ouvertes restent ouvertes)
  const load = useCallback(async (silent = false) => {
    if (silent !== true) setLoading(true)
    try {
      let data = []
      if (activeTab === 'invoices') {
        const r = await api.get('/documents?type=invoice&per_page=100')
        data = r.data.data || r.data.documents || []
      } else if (activeTab === 'quotes') {
        const r = await api.get('/documents?type=quote&per_page=100')
        data = r.data.data || r.data.documents || []
      } else if (activeTab === 'expenses') {
        const r = await api.get('/expenses?per_page=100')
        data = r.data.data || r.data.expenses || []
      } else {
        const r = await api.get('/revenues?per_page=100')
        data = r.data.data || r.data.revenues || []
      }
      // Trier par date décroissante
      data.sort((a, b) => new Date(b.issue_date || b.date || b.created_at) - new Date(a.issue_date || a.date || a.created_at))
      setItems(data)
    } catch { toast.error('Impossible de charger les données') }
    finally { if (silent !== true) setLoading(false) }
  }, [activeTab])

  useEffect(() => { load() }, [load])

  // Recharger quand la fenêtre reprend le focus (retour depuis le formulaire d'édition)
  useEffect(() => {
    const handleFocus = () => load()
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [load])

  // Filtrage
  const filtered = items.filter(item => {
    const q = search.toLowerCase()

    // Filtre client (depuis la fiche client)
    const itemClientId = item.client_id ?? item.client?.id
    const matchClient = !clientIdFilter || String(itemClientId ?? '') === String(clientIdFilter)

    const matchSearch = !q ||
      (item.client_name   || '').toLowerCase().includes(q) ||
      (item.client?.name  || '').toLowerCase().includes(q) ||
      (item.supplier_name || '').toLowerCase().includes(q) ||
      (item.description   || '').toLowerCase().includes(q) ||
      (item.reference_number || '').toLowerCase().includes(q) ||
      (item.name          || '').toLowerCase().includes(q) ||
      (item.notes         || '').toLowerCase().includes(q)

    // Filtre statut (factures + dépenses)
    let matchStatus = true
    if (filterStatus !== 'all' && filterStatus !== 'custom' && (activeTab === 'invoices' || activeTab === 'expenses')) {
      const s = item.payment_status || item.status
      if (filterStatus === 'paid')               matchStatus = s === 'paid'
      if (filterStatus === 'unpaid')             matchStatus = s === 'unpaid' || s === 'draft' || s === 'overdue' || s === 'sent'
      if (filterStatus === 'partial')            matchStatus = s === 'partially_paid' || s === 'partial'
      if (filterStatus === 'unpaid_and_pending') matchStatus = s !== 'paid'
    }

    // Filtre date (devis + recettes)
    let matchDate = true
    const itemDate = new Date(item.issue_date || item.date || item.created_at)
    const now = new Date()
    if (filterStatus === 'custom' && customStart && customEnd) {
      // Filtre personnalisé — date de création (issue_date)
      const start = new Date(customStart); start.setHours(0, 0, 0, 0)
      const end   = new Date(customEnd);   end.setHours(23, 59, 59, 999)
      matchDate = itemDate >= start && itemDate <= end
    } else if (filterStatus !== 'all' && (activeTab === 'quotes' || activeTab === 'receipts')) {
      const d = itemDate
      if (filterStatus === 'today') {
        matchDate = d.toDateString() === now.toDateString()
      } else if (filterStatus === 'week') {
        const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay() + 1); weekStart.setHours(0,0,0,0)
        const weekEnd   = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6); weekEnd.setHours(23,59,59,999)
        matchDate = d >= weekStart && d <= weekEnd
      } else if (filterStatus === 'month') {
        matchDate = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
      }
    }

    return matchClient && matchSearch && matchStatus && matchDate
  })

  // Grouper par mois
  const grouped = {}
  filtered.forEach(item => {
    const key = getMonthKey(item.issue_date || item.date || item.created_at)
    if (!grouped[key]) grouped[key] = []
    grouped[key].push(item)
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h1 style={{ fontSize: '28px', fontWeight: '700', color: '#111', margin: 0 }}>Suivi des opérations</h1>
        </div>
        {/* Badge Pro + Avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <UserBadge size={48} />
        </div>
      </div>

      {/* ── Onglets + Recherche ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 28px 16px', flexWrap: 'wrap' }}>
        {TABS.map(tab => (
          <button key={tab.key} onClick={() => { setActiveTab(tab.key); setFilterStatus('all'); setCustomStart(null); setCustomEnd(null); setFilterView('list'); setFilterOpen(false) }}
            style={{
              padding: '9px 22px', borderRadius: '25px', border: 'none',
              fontSize: '15px', fontWeight: '600', cursor: 'pointer',
              backgroundColor: activeTab === tab.key ? '#1E88E5' : 'transparent',
              color: activeTab === tab.key ? '#fff' : '#333',
              transition: 'all 0.15s',
            }}>
            {tab.label}
          </button>
        ))}

        {/* Barre recherche + filtre intégré — même design que le mobile */}
        <div style={{ flex: 1, minWidth: '200px', position: 'relative', marginLeft: '8px' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            backgroundColor: '#f0f0f0', borderRadius: '25px', padding: '10px 16px',
          }}>
            {/* Icône loupe */}
            <Search size={18} color="#888" style={{ flexShrink: 0 }} />

            {/* Input */}
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              onClick={e => e.stopPropagation()}
              placeholder="Rechercher"
              style={{ flex: 1, border: 'none', background: 'none', outline: 'none', fontSize: '15px', color: '#333' }}
            />

            {/* Bouton ✕ si texte */}
            {search && (
              <button onClick={() => setSearch('')}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0', display: 'flex', alignItems: 'center' }}>
                <X size={16} color="#aaa" />
              </button>
            )}

            {/* Séparateur */}
            <div style={{ width: '1px', height: '18px', backgroundColor: '#ddd', flexShrink: 0 }} />

            {/* Icône filtre entonnoir */}
            <button
              onClick={e => { e.stopPropagation(); setFilterOpen(v => !v) }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0', display: 'flex', alignItems: 'center' }}
            >
              <SlidersHorizontal
                size={18}
                color={filterStatus !== 'all' ? '#1E88E5' : '#888'}
              />
            </button>
          </div>

          {/* Dropdown filtre — style popup comme mobile */}
          {filterOpen && (
            <>
              {/* Overlay pour fermer */}
              <div
                onClick={() => setFilterOpen(false)}
                style={{ position: 'fixed', inset: 0, zIndex: 99 }}
              />
              <div style={{
                position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 100,
                backgroundColor: '#fff', borderRadius: '16px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.14)',
                padding: '8px', minWidth: filterView === 'calendar' ? 300 : 200,
              }}>
                {filterView === 'list' ? (
                  /* Options selon l'onglet actif */
                  ((activeTab === 'invoices' || activeTab === 'expenses') ? [
                    { value: 'all',     label: 'Tout' },
                    { value: 'paid',    label: 'Payée' },
                    { value: 'partial', label: 'En cours' },
                    { value: 'unpaid',  label: 'Impayée' },
                    { value: 'custom',  label: 'Personnaliser' },
                  ] : [
                    { value: 'all',   label: 'Tout' },
                    { value: 'today', label: "Aujourd'hui" },
                    { value: 'week',  label: 'Cette semaine' },
                    { value: 'month', label: 'Ce mois' },
                    { value: 'custom', label: 'Personnaliser' },
                  ]).map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => {
                        if (opt.value === 'custom') {
                          // Ouvrir la vue calendrier pour choisir une plage de dates
                          setLocalStart(customStart)
                          setLocalEnd(customEnd)
                          setFilterView('calendar')
                        } else {
                          setFilterStatus(opt.value)
                          setFilterOpen(false)
                        }
                      }}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        width: '100%', padding: '10px 16px',
                        background: filterStatus === opt.value ? '#e8f4ff' : 'none',
                        border: 'none', borderRadius: '10px',
                        fontSize: '15px', fontWeight: filterStatus === opt.value ? '600' : '400',
                        color: filterStatus === opt.value ? '#1E88E5' : '#333',
                        cursor: 'pointer', textAlign: 'left',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {opt.value === 'custom' && <Calendar size={15} color="#1E88E5" />}
                        {opt.label}
                      </span>
                      {filterStatus === opt.value && (
                        <span style={{
                          width: 18, height: 18, borderRadius: '50%',
                          backgroundColor: '#1E88E5',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0,
                        }}>
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                            <path d="M2 5l2.5 2.5L8 3" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </span>
                      )}
                    </button>
                  ))
                ) : (
                  /* Vue calendrier — filtre personnalisé par date de création */
                  <div style={{ padding: '8px 4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
                      <button
                        onClick={() => setFilterView('list')}
                        style={{
                          width: 28, height: 28, borderRadius: '50%',
                          border: '1px solid #ddd', background: '#fff', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }}
                      >
                        <ChevronDown size={14} color="#555" style={{ transform: 'rotate(90deg)' }} />
                      </button>
                      <span style={{ flex: 1, textAlign: 'center', fontSize: 14, fontWeight: 700, color: '#1A1A2E' }}>
                        Personnaliser
                      </span>
                      <div style={{ width: 28 }} />
                    </div>

                    {/* Même calendrier que le dashboard */}
                    <RangeDatePicker
                      startDate={localStart}
                      endDate={localEnd}
                      onRangeChange={(s, e) => { setLocalStart(s); setLocalEnd(e) }}
                      accentColor="#1E88E5"
                    />

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: 12, padding: '0 4px' }}>
                      {filterStatus === 'custom' && (
                        <button
                          onClick={() => { setFilterStatus('all'); setCustomStart(null); setCustomEnd(null); setFilterView('list') }}
                          style={{
                            padding: '9px 16px', background: 'transparent', color: '#888',
                            border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                          }}
                        >
                          Effacer
                        </button>
                      )}
                      <div style={{ flex: 1 }} />
                      <button
                        disabled={!localStart}
                        onClick={() => {
                          const end = localEnd || localStart
                          setCustomStart(localStart)
                          setCustomEnd(end)
                          setFilterStatus('custom')
                          setFilterView('list')
                          setFilterOpen(false)
                        }}
                        style={{
                          padding: '9px 24px',
                          backgroundColor: localStart ? '#1E88E5' : '#e0e0e0',
                          color: '#fff', border: 'none', borderRadius: 10,
                          fontSize: 14, fontWeight: 600,
                          cursor: localStart ? 'pointer' : 'not-allowed',
                        }}
                      >
                        Valider
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Contenu ── */}
      <div style={{ flex: 1, padding: '16px 28px 28px', overflowY: 'auto', backgroundColor: '#f4f6f8', borderRadius: '16px 16px 0 0', margin: '0 16px' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
            <div style={{ width: 36, height: 36, border: '3px solid #e0e0e0', borderTopColor: '#1E88E5', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px', color: '#bbb', fontSize: '15px' }}>
            Aucun élément trouvé
          </div>
        ) : (
          <>
            {/* ── Header colonnes ── */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: COL_TEMPLATE,
              gap: COL_GAP,
              padding: COL_PADDING,
              marginBottom: '4px',
            }}>
              {['Nom', 'Référence', 'Date', 'Montant', (activeTab === 'quotes' || activeTab === 'receipts') ? '' : 'Statut', ''].map((h, i) => (
                <span key={i} style={{
                  fontSize: '14px', fontWeight: '700', color: '#aaa',
                  textTransform: 'uppercase', letterSpacing: '0.6px',
                  textAlign: i === 5 ? 'right' : 'left',
                }}>
                  {h}
                </span>
              ))}
            </div>

            {Object.entries(grouped).map(([month, monthItems]) => (
              <div key={month}>
                <div style={{ fontSize: '13px', fontWeight: '600', color: '#888', marginBottom: '6px', marginTop: '16px', paddingLeft: '4px' }}>
                  {month}
                </div>
                {monthItems.map(item => (
                  <HistoryCard key={item.id} item={item} type={activeTab} onRefresh={load} onSilentRefresh={() => load(true)} onDeleted={setDeletedInvoice} />
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      {deletedInvoice && (() => {
        const done = formatRestocked(deletedInvoice)
        const toStock = done.length > 0 && can('products.view')
        return (
          <ConfirmDialog
            open={true}
            icon="success"
            title="Facture supprimée"
            message={done.length ? (
              <>
                <div>La facture a bien été supprimée. Ces produits sont revenus en stock :</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0 0', fontSize: 17, color: '#333' }}>
                  {done.map((l) => <li key={l} style={{ padding: '4px 0' }}>{l}</li>)}
                </ul>
              </>
            ) : 'La facture a bien été supprimée.'}
            confirmLabel={toStock ? 'Voir le stock' : 'Fermer'}
            cancelLabel="Fermer"
            hideCancel={!toStock}
            onConfirm={() => { setDeletedInvoice(null); if (toStock) navigate('/stock') }}
            onCancel={() => setDeletedInvoice(null)}
          />
        )
      })()}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
