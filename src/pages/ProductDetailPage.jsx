import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Package, Wrench, Pencil, Archive, ArchiveRestore, Trash2, ArrowDownLeft, ArrowUpRight, SlidersHorizontal, History, ArrowLeftRight } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Header from '../components/layout/Header'
import Spinner from '../components/ui/Spinner'
import EmptyState from '../components/ui/EmptyState'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import ProductFormModal from '../components/stock/ProductFormModal'
import MovementModal from '../components/stock/MovementModal'
import TransferModal from '../components/stock/TransferModal'
import MovementRow from '../components/stock/MovementRow'
import MovementTotals from '../components/stock/MovementTotals'
import stockStatus from '../components/stock/stockStatus'
import PAGE_MIN_HEIGHT from '../components/stock/pageHeight'
import { productService, fmtQty, fmtMoney, apiError, unitFor } from '../services/productService'
import useCan from '../hooks/useCan'

const PRIMARY = '#1E88E5'
const card = { background: '#fff', borderRadius: 16, padding: 18 }
const PER_PAGE = 20

/** Fiche d'un produit : stock actuel, prix, mouvements. Modifier, archiver et supprimer sont dans le menu. */
export default function ProductDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const can = useCan()
  const canWrite = can('products.write')
  const canDelete = can('products.delete')
  const seeSale = can('stock.see_sale_price')
  const seeCost = can('stock.see_cost')
  const seeProfit = seeCost && can('stock.see_profit')

  const [product, setProduct] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [movements, setMovements] = useState([])
  const [totals, setTotals] = useState([])
  const [entered, setEntered] = useState(null)
  const [meta, setMeta] = useState(null)          // { current, last }
  const [loadingMovements, setLoadingMovements] = useState(true)
  const [categories, setCategories] = useState([])
  const [movementType, setMovementType] = useState(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)    // { title, message, label, color, action }

  const loadProduct = useCallback(async () => {
    try { setProduct((await productService.get(id)).data.product); setLoadError('') }
    catch (err) { setLoadError(err?.response?.status === 404 ? 'Ce produit est introuvable dans cette entreprise.' : apiError(err, 'Impossible de charger le produit')) }
  }, [id])

  const loadMovements = useCallback(async (page = 1) => {
    setLoadingMovements(true)
    try {
      const res = await productService.movements(id, { page, per_page: PER_PAGE })
      setMovements((previous) => (page === 1 ? res.data.data : [...previous, ...res.data.data]))
      setTotals(res.data.totals || [])
      setEntered(res.data.entered_quantity ?? null)
      setMeta({ current: res.data.current_page, last: res.data.last_page })
    } catch (err) { toast.error(apiError(err, "Impossible de charger l'historique")) }
    finally { setLoadingMovements(false) }
  }, [id])

  const loadCategories = useCallback(async () => {
    try { setCategories((await productService.categories()).data.categories || []) } catch { /* la fiche reste utilisable */ }
  }, [])

  useEffect(() => { setProduct(null); setMovements([]); setTotals([]); setEntered(null); setMeta(null); loadProduct(); loadMovements(1) }, [loadProduct, loadMovements])
  useEffect(() => { loadCategories() }, [loadCategories])

  const run = async (fn, success, { leave = false } = {}) => {
    try {
      await fn()
      toast.success(success)
      if (leave) navigate('/stock')
      else loadProduct()
    } catch (err) { toast.error(apiError(err)) }
  }

  const askArchive = () => setConfirm({
    title: 'Archiver ce produit ?', message: `« ${product.name} » disparaîtra du catalogue et des choix dans les documents. Son historique est conservé et vous pourrez le restaurer.`,
    label: 'Archiver', color: '#FF9800', action: () => run(() => productService.archive(product.id), 'Produit archivé', { leave: true }),
  })
  const askDelete = () => setConfirm({
    title: 'Supprimer ce produit ?', message: `« ${product.name} » sera supprimé définitivement. Un produit déjà utilisé dans un document ne peut qu'être archivé.`,
    label: 'Supprimer', color: '#E53935', action: () => run(() => productService.remove(product.id), 'Produit supprimé', { leave: true }),
  })

  const pick = (action) => () => { setMenuOpen(false); action() }

  const back = (
    <button onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/stock'))}
      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px', background: '#fff', border: '1px solid #e0e0e0', borderRadius: 12, fontSize: 16, fontWeight: 600, color: '#333', cursor: 'pointer' }}>
      <ArrowLeft size={16} /> Retour
    </button>
  )

  const menu = product && (canWrite || canDelete) && (
    <div style={{ position: 'relative' }}>
      <button onClick={() => setMenuOpen((open) => !open)} aria-label="Actions sur le produit" aria-expanded={menuOpen}
        style={{ display: 'flex', gap: 4, padding: '14px 12px', background: 'none', border: 'none', cursor: 'pointer' }}>
        {[0, 1, 2].map((i) => <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: PRIMARY }} />)}
      </button>
      {menuOpen && (
        <>
          <div onClick={() => setMenuOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 20 }} />
          <div style={{ position: 'absolute', right: 0, top: 42, zIndex: 21, minWidth: 190, background: '#fff', borderRadius: 12, boxShadow: '0 8px 28px rgba(0,0,0,0.16)', padding: '6px 0' }}>
            {canWrite && <MenuItem icon={Pencil} color="#757575" textColor="#000" onClick={pick(() => setFormOpen(true))}>Modifier</MenuItem>}
            {canDelete && (product.is_archived
              ? <MenuItem icon={ArchiveRestore} color="#388E3C" onClick={pick(() => run(() => productService.restore(product.id), 'Produit restauré'))}>Restaurer</MenuItem>
              : <MenuItem icon={Archive} color="#FB8C00" onClick={pick(askArchive)}>Archiver</MenuItem>)}
            {canDelete && <MenuItem icon={Trash2} color="#E53935" onClick={pick(askDelete)}>Supprimer</MenuItem>}
          </div>
        </>
      )}
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: PAGE_MIN_HEIGHT }}>
      <Header title="Fiche produit" actions={<>{back}{menu}</>} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#f4f6f8', padding: 24 }}>
        {loadError ? (
          <div style={{ ...card, maxWidth: 520, margin: '0 auto' }}>
            <EmptyState icon={Package} title="Produit indisponible" description={loadError}
              action={<Link to="/stock" style={{ color: PRIMARY, fontWeight: 600 }}>Revenir au stock</Link>} />
          </div>
        ) : !product ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><Spinner /></div>
        ) : (
          <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 16 }}>
            <div style={{ flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Identity product={product} />
              {product.track_stock && <StockCard product={product} canMove={can('stock.move') && !product.is_archived} onMove={setMovementType} onTransfer={() => setTransferOpen(true)} />}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
                {seeSale && <PriceTile label="Prix de vente" value={fmtMoney(product.sale_price)} />}
                {seeCost && <PriceTile label="Prix d'achat" value={fmtMoney(product.purchase_price)} />}
                {seeProfit && Number(product.sale_price) > 0 && Number(product.purchase_price) > 0 && (
                  <PriceTile label="Bénéfice par unité" value={fmtMoney(Number(product.sale_price) - Number(product.purchase_price))} />
                )}
                {seeCost && product.track_stock && <PriceTile label="Valeur" value={fmtMoney(product.stock_value)} />}
              </div>
              {product.track_stock && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                  <PriceTile label="Total entré en stock" value={entered === null ? '…' : fmtQty(entered)} />
                  {seeCost && <PriceTile label="Montant des entrées" value={entered === null ? '…' : enteredAmount(totals)} />}
                </div>
              )}
            </div>

            {product.track_stock && (
              <div style={{ ...card, flex: '1.3 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <h2 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700, color: '#000' }}>Historique des mouvements</h2>
                <MovementTotals totals={totals} />
                {movements.map((m, i) => (
                  <div key={m.id} style={{ borderTop: i ? '1px solid #f0f0f0' : 'none' }}><MovementRow movement={m} /></div>
                ))}
                {loadingMovements && <div style={{ display: 'flex', justifyContent: 'center', padding: 16 }}><Spinner /></div>}
                {!loadingMovements && movements.length === 0 && (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center', color: '#888', fontSize: 15 }}>
                    <History size={34} color="#bbb" />
                    <span>Aucun mouvement pour l'instant. Les entrées, sorties et ajustements apparaîtront ici.</span>
                  </div>
                )}
                {!loadingMovements && meta && meta.current < meta.last && (
                  <div style={{ textAlign: 'center', paddingTop: 8 }}>
                    <button onClick={() => loadMovements(meta.current + 1)} style={{ background: 'none', border: 'none', color: PRIMARY, fontWeight: 600, fontSize: 16, cursor: 'pointer' }}>Voir plus</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {product && (
        <>
          {movementType && (
            <MovementModal key={movementType} type={movementType} product={product} onClose={() => setMovementType(null)}
              onSaved={(updated) => { setProduct(updated); loadMovements(1) }} />
          )}
          {transferOpen && (
            <TransferModal product={product} onClose={() => setTransferOpen(false)}
              onSaved={(updated) => { setProduct(updated); loadMovements(1) }} />
          )}
          <ProductFormModal isOpen={formOpen} onClose={() => setFormOpen(false)} product={product} categories={categories}
            onSaved={() => { loadProduct(); loadMovements(1) }} onCategoriesChanged={() => { loadCategories(); loadProduct() }} />
        </>
      )}
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.label}
        confirmColor={confirm?.color}
        icon={confirm?.label === 'Supprimer' ? 'delete' : 'warning'}
        onConfirm={() => { const action = confirm?.action; setConfirm(null); action?.() }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}

function MenuItem({ icon: Icon, color, textColor, onClick, children }) {
  return (
    <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '11px 18px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 500, color: textColor || color, textAlign: 'left' }}>
      <Icon size={18} color={color} /> {children}
    </button>
  )
}

function Identity({ product }) {
  const status = stockStatus(product)
  const Fallback = product.track_stock ? Package : Wrench
  const details = [product.reference, product.category?.name].filter(Boolean).join(' · ')
  return (
    <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{ width: 72, height: 72, borderRadius: 14, background: '#E3F2FD', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
        {product.photo_url ? <img src={product.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Fallback size={30} color={PRIMARY} />}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 19, fontWeight: 700, color: '#000', overflowWrap: 'anywhere' }}>{product.name}</div>
        {details && <div style={{ fontSize: 15, color: '#888' }}>{details}</div>}
        <span style={{ display: 'inline-block', marginTop: 6, padding: '3px 10px', borderRadius: 9, background: status.tint, color: status.color, fontSize: 14, fontWeight: 700 }}>{status.label}</span>
      </div>
    </div>
  )
}

function StockCard({ product, canMove, onMove, onTransfer }) {
  const quantity = Number(product.stock_quantity)
  const min = Number(product.min_stock)
  const status = stockStatus(product)
  // Jauge : le repère marque le seuil d'alerte ; l'échelle va jusqu'à deux fois le seuil (ou la quantité si elle le dépasse).
  const scale = Math.max(min * 2, quantity, 1)
  const percent = (value) => `${Math.min(Math.max(value / scale, 0), 1) * 100}%`

  return (
    <div style={{ ...card, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', padding: '28px 24px' }}>
      <div style={{ fontSize: 15, color: '#888' }}>En stock</div>
      <div>
        <span style={{ fontSize: 64, fontWeight: 700, color: status.color }}>{fmtQty(quantity)}</span>
        <span style={{ marginLeft: 8, fontSize: 17, color: '#888' }}>{unitFor(product.stock_quantity, product.unit)}</span>
      </div>
      {min > 0 && (
        <>
          <div style={{ position: 'relative', height: 8, borderRadius: 4, background: '#ECEFF1', marginTop: 10 }}>
            <div style={{ width: percent(quantity), height: 8, borderRadius: 4, background: status.color }} />
            <div style={{ position: 'absolute', left: percent(min), top: -3, width: 2, height: 14, marginLeft: -1, background: '#455A64' }} />
          </div>
          <div style={{ marginTop: 8, fontSize: 14, color: '#888' }}>Seuil d'alerte : {fmtQty(min)} {unitFor(min, product.unit)}</div>
        </>
      )}
      {product.locations?.length > 1 && (
        <div style={{ marginTop: 18, textAlign: 'left', borderTop: '1px solid #ECEFF1', paddingTop: 10 }}>
          {product.locations.map((l) => (
            <div key={l.location_id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '4px 0', fontSize: 15, color: '#000' }}>
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{l.name}</span>
              <strong>{fmtQty(l.quantity)} {unitFor(l.quantity, product.unit)}</strong>
            </div>
          ))}
        </div>
      )}
      {canMove && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 28 }}>
          <MoveButton icon={ArrowDownLeft} primary onClick={() => onMove('in')}>Entrée</MoveButton>
          <MoveButton icon={ArrowUpRight} onClick={() => onMove('out')}>Sortie</MoveButton>
          <MoveButton icon={SlidersHorizontal} onClick={() => onMove('adjustment')}>Ajuster</MoveButton>
          {product.locations?.length > 1 && <MoveButton icon={ArrowLeftRight} onClick={onTransfer}>Transférer</MoveButton>}
        </div>
      )}
    </div>
  )
}

function MoveButton({ icon: Icon, primary, onClick, children }) {
  return (
    <button onClick={onClick} style={{ flex: '1 1 80px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '16px 0', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, background: primary ? PRIMARY : '#F1F3F5', color: primary ? '#fff' : '#222' }}>
      <Icon size={20} /> {children}
    </button>
  )
}

/** Montant de tout ce qui est entré en stock ; la devise n'est précisée que s'il y en a plusieurs. */
function enteredAmount(totals) {
  const rows = totals.filter((t) => Number(t.in) !== 0)
  if (rows.length > 1) return rows.map((t) => `${fmtMoney(t.in)} ${t.currency}`).join(' + ')
  return fmtMoney(rows[0]?.in ?? 0)
}

function PriceTile({ label, value }) {
  return (
    <div style={{ background: '#fff', borderRadius: 12, padding: '10px 14px', minWidth: 0, textAlign: 'center' }}>
      <div style={{ fontSize: 14, color: '#888' }}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 700, color: '#000', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
    </div>
  )
}
