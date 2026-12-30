import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Phone, MessageCircle, Mail, Pencil, ArrowLeft } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Header from '../components/layout/Header'
import Spinner from '../components/ui/Spinner'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import SupplierFormModal from '../components/supplier/SupplierFormModal'
import PAGE_MIN_HEIGHT from '../components/stock/pageHeight'
import { supplierService, supplierMoney, purchasesLabel } from '../services/supplierService'
import { apiError, fmtQty, unitFor } from '../services/productService'
import useCan from '../hooks/useCan'

const PRIMARY = '#1E88E5'
const card = { background: '#fff', borderRadius: 14, padding: 16, minWidth: 0 }
const outline = { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: '#fff', color: '#333', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 15, fontWeight: 600, cursor: 'pointer', textDecoration: 'none' }
const action = { ...outline, background: '#E3F2FD', border: 'none', color: PRIMARY }
const line = { ...card, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', textDecoration: 'none', color: '#000', marginBottom: 8 }
const STATUS = { paid: 'Payée', unpaid: 'Non payée', partial: 'Partielle' }
const day = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('fr-FR') : '—')

export default function SupplierDetailPage() {
  const { id } = useParams()
  const can = useCan()
  const seeCost = can('stock.see_cost')
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(null) // 'archive' | 'delete'

  const load = useCallback(async () => {
    try { setData((await supplierService.get(id)).data) }
    catch (err) { toast.error(apiError(err, 'Fournisseur introuvable')); navigate('/suppliers', { replace: true }) }
  }, [id, navigate])
  useEffect(() => { load() }, [load])

  if (!data) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner /></div>
  const s = data.supplier
  const digits = (s.phone || '').replace(/[^0-9+]/g, '')
  const unused = data.purchases_count === 0 && data.products.length === 0

  const run = async (call, message, then = load) => {
    setConfirm(null)
    try { await call(); toast.success(message); then() } catch (err) { toast.error(apiError(err)) }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: PAGE_MIN_HEIGHT }}>
      <Header title={s.name} actions={
        <>
          <Link to="/suppliers" style={outline}><ArrowLeft size={16} /> Retour</Link>
          {can('suppliers.write') && <button style={outline} onClick={() => setEditing(true)}><Pencil size={16} /> Modifier</button>}
        </>
      } />
      <div style={{ flex: 1, background: '#f4f6f8', padding: 24 }}>
        {s.is_archived && <p style={{ color: '#E65100', fontWeight: 600, marginTop: 0 }}>Fournisseur archivé</p>}
        {(digits || s.email) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {digits && <a style={action} href={`tel:${digits}`}><Phone size={16} /> Appeler</a>}
            {digits && <a style={action} href={`https://wa.me/${digits.replace('+', '')}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>}
            {s.email && <a style={action} href={`mailto:${s.email}`}><Mail size={16} /> E-mail</a>}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 12 }}>
          {[...(seeCost ? [['Total acheté', purchasesLabel(s.purchases)]] : []), ['Achats', data.purchases_count], ['Dernier achat', day(data.last_purchase_at)]].map(([label, value]) => (
            <div key={label} style={{ ...card, textAlign: 'center' }}>
              <div style={{ fontSize: 14, color: '#888' }}>{label}</div>
              <div style={{ fontSize: 22, fontWeight: 700, overflowWrap: 'anywhere' }}>{value}</div>
            </div>
          ))}
        </div>
        <div style={{ ...card, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          {[['Téléphone', s.phone], ['E-mail', s.email], ['Adresse', s.address], ["N° d'immatriculation", s.registration], ['Secteur', s.sector]].map(([label, value]) => (
            <div key={label} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <div style={{ fontSize: 13, color: '#888' }}>{label}</div>{value || '—'}
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginTop: 16 }}>
          <section style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: 17 }}>Produits fournis</h3>
            {data.products.length === 0 && <p style={{ color: '#888' }}>Aucun produit lié.</p>}
            {data.products.map((p) => (
              <Link key={p.id} to={`/stock/${p.id}`} style={line}>
                <span style={{ minWidth: 0 }}><b>{p.name}</b><br /><small style={{ color: '#888' }}>{p.track_stock ? `Stock : ${fmtQty(p.stock_quantity)} ${unitFor(p.stock_quantity, p.unit)}` : 'Service'}</small></span>
                {seeCost && <span style={{ textAlign: 'right' }}><b>{supplierMoney(p.last_price, p.last_price_currency)}</b><br /><small style={{ color: '#888' }}>dernier prix</small></span>}
              </Link>
            ))}
          </section>
          {seeCost && (
          <section style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: 17 }}>Historique des achats</h3>
            {data.expenses.length === 0 && <p style={{ color: '#888' }}>Aucun achat enregistré.</p>}
            {data.expenses.map((e) => (
              <Link key={e.id} to={`/expenses/${e.id}/edit`} style={line}>
                <span style={{ minWidth: 0 }}><b>{e.reference_number || e.description}</b><br /><small style={{ color: '#888' }}>{day(e.date)} · {STATUS[e.payment_status] || e.payment_status}</small></span>
                <b>{supplierMoney(e.amount, e.currency)}</b>
              </Link>
            ))}
          </section>
          )}
        </div>

        {can('suppliers.delete') && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
            {s.is_archived
              ? <button style={outline} onClick={() => run(() => supplierService.restore(s.id), 'Fournisseur restauré')}>Restaurer</button>
              : <button style={outline} onClick={() => setConfirm('archive')}>Archiver</button>}
            {unused && <button style={{ ...outline, color: '#E53935' }} onClick={() => setConfirm('delete')}>Supprimer</button>}
          </div>
        )}
      </div>

      <SupplierFormModal isOpen={editing} onClose={() => setEditing(false)} onSaved={load} supplier={s} />
      <ConfirmDialog open={confirm === 'archive'} icon="warning" title={`Archiver ${s.name} ?`} message="Il ne sera plus proposé. Son historique est conservé."
        confirmLabel="Archiver" onCancel={() => setConfirm(null)} onConfirm={() => run(() => supplierService.archive(s.id), 'Fournisseur archivé')} />
      <ConfirmDialog open={confirm === 'delete'} icon="delete" title={`Supprimer ${s.name} ?`} message="Cette suppression est définitive."
        confirmLabel="Supprimer" onCancel={() => setConfirm(null)} onConfirm={() => run(() => supplierService.remove(s.id), 'Fournisseur supprimé', () => navigate('/suppliers'))} />
    </div>
  )
}
