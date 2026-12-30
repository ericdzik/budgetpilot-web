import useCan from '../../hooks/useCan'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Shapes, X } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import CustomSelect from '../ui/CustomSelect'
import Chip from './Chip'
import CategoriesModal from './CategoriesModal'
import ProductThumb from './ProductThumb'
import IconPickerModal from './IconPickerModal'
import SupplierSelect from '../supplier/SupplierSelect'
import { productService, parseNumber, fmtMoney, apiError, unitFor } from '../../services/productService'

const PRIMARY = '#1E88E5'
const field = { width: '100%', padding: '11px 14px', borderRadius: 12, border: '1px solid #e0e0e0', background: '#fff', fontSize: 16, color: '#000', outline: 'none', boxSizing: 'border-box' }
const label = { display: 'block', fontSize: 15, color: '#000', marginBottom: 6 }
const hint = { margin: '6px 0 0', fontSize: 14, color: '#777' }
const block = { border: '1px solid #eef0f2', borderRadius: 16, padding: 16, marginBottom: 12 }
const twoColumns = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }

const PRODUCT_UNITS = ['pièce', 'kg', 'litre', 'sac', 'carton', 'mètre']
const SERVICE_UNITS = ['heure', 'jour', 'forfait', 'pièce', 'mètre']
const unitsFor = (track) => (track ? PRODUCT_UNITS : SERVICE_UNITS)

const EMPTY = { name: '', reference: '', category_id: '', supplier_id: '', unit: 'pièce', sale_price: '', purchase_price: '', min_stock: '', opening_stock: '', track_stock: true }
const NEW_UNIT = { id: null, name: '', factor: '', sale_price: '', purchase_price: '' }
const asInput = (value) => (Number(value) ? String(Number(value)) : '')

/** Fiche produit : création et modification. Le stock lui-même ne se règle jamais ici (il vient des mouvements). */
export default function ProductFormModal({ isOpen, onClose, onSaved, onCategoriesChanged, product, categories = [] }) {
  const can = useCan()
  const seeSale = can('stock.see_sale_price')
  const seeCost = can('stock.see_cost')
  const seeProfit = seeCost && seeSale && can('stock.see_profit')
  const [form, setForm] = useState(EMPTY)
  const [packs, setPacks] = useState([])           // conditionnements (carton de 24…)
  const [otherUnit, setOtherUnit] = useState(false) // « Autre… » : l'unité se saisit librement
  const [removePhoto, setRemovePhoto] = useState(false)   // la photo d'un produit existant est retirée
  const [icon, setIcon] = useState(null)
  const [iconColor, setIconColor] = useState(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [limitReached, setLimitReached] = useState(false)
  const editing = !!product

  useEffect(() => {
    if (!isOpen) return
    const next = product ? {
      ...EMPTY,
      name: product.name || '', reference: product.reference || '', category_id: product.category_id || '', supplier_id: product.supplier_id || '',
      unit: product.unit || 'pièce', sale_price: asInput(product.sale_price), purchase_price: asInput(product.purchase_price),
      min_stock: asInput(product.min_stock), track_stock: !!product.track_stock,
    } : EMPTY
    setForm(next)
    setPacks((product?.units || []).map((u) => ({ id: u.id, name: u.name, factor: asInput(u.factor), sale_price: asInput(u.sale_price), purchase_price: asInput(u.purchase_price), is_used: !!u.is_used })))
    setOtherUnit(!unitsFor(next.track_stock).includes(next.unit))
    setError(''); setLimitReached(false); setRemovePhoto(false); setIcon(product?.icon || null); setIconColor(product?.icon_color || null); setPickerOpen(false); setSaving(false); setCategoriesOpen(false)
  }, [isOpen, product])

  const hasPhoto = !!product?.photo_url && !removePhoto
  const thumb = { photo_url: hasPhoto ? product.photo_url : null, icon, icon_color: iconColor, track_stock: form.track_stock }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  // L'unité habituelle change avec le type (un service se vend à l'heure, au forfait…)
  const setType = (track) => setForm((f) => {
    if (f.track_stock === track) return f
    const units = unitsFor(track)
    return { ...f, track_stock: track, unit: otherUnit || units.includes(f.unit) ? f.unit : units[0] }
  })

  const sale = parseNumber(form.sale_price) || 0
  const cost = parseNumber(form.purchase_price) || 0
  const margin = sale > 0 && cost > 0 ? sale - cost : null

  const submit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Le nom est obligatoire.'); return }
    const numbers = [form.sale_price, form.purchase_price, form.min_stock, form.opening_stock]
    const packList = form.track_stock ? packs : []
    for (const k of packList) {
      if (!k.name.trim()) { setError('Donnez un nom à chaque conditionnement (carton, sac…).'); return }
      if (!(parseNumber(k.factor) > 1)) { setError(`« ${k.name.trim()} » doit contenir plus d'une unité.`); return }
      if ([k.sale_price, k.purchase_price].some((v) => v !== '' && !(parseNumber(v) >= 0))) { setError('Les prix doivent être des nombres positifs.'); return }
    }
    if (numbers.some((v) => v !== '' && !(parseNumber(v) >= 0))) { setError('Les prix et les quantités doivent être des nombres positifs.'); return }
    setSaving(true); setError(''); setLimitReached(false)
    const data = {
      name: form.name.trim(),
      reference: form.reference.trim() || null,
      category_id: form.category_id || null,
      supplier_id: form.supplier_id || null,
      unit: form.unit.trim() || 'pièce',
      sale_price: sale,
      purchase_price: cost,
      track_stock: form.track_stock,
      min_stock: form.track_stock ? (parseNumber(form.min_stock) || 0) : 0,
    }
    data.icon = icon
    data.icon_color = icon ? iconColor : null
    if (removePhoto) data.remove_photo = true

    try {
      const res = editing ? await productService.update(product.id, data) : await productService.create(data)
      let saved = res.data.product
      // Conditionnements : la liste envoyée remplace celle du produit (rien à envoyer si aucun avant ni après)
      const hadPacks = (product?.units || []).length > 0
      if (form.track_stock && (packs.length > 0 || hadPacks)) {
        try {
          saved = (await productService.saveUnits(saved.id, packs.map((k) => ({
            id: k.id, name: k.name.trim(), factor: parseNumber(k.factor),
            sale_price: k.sale_price === '' ? null : parseNumber(k.sale_price), purchase_price: k.purchase_price === '' ? null : parseNumber(k.purchase_price),
          })))).data.product
        } catch (err) {
          toast.error(`Produit enregistré, mais pas ses conditionnements : ${apiError(err)}`, { duration: 8000 })
        }
      }
      // Stock de départ : première entrée du produit tout juste créé
      const opening = parseNumber(form.opening_stock) || 0
      if (!editing && form.track_stock && opening > 0) {
        try {
          saved = (await productService.addMovement(saved.id, { type: 'in', quantity: opening, reason: 'opening' })).data.product
        } catch (err) {
          // Le produit existe : on le dit, et le stock se saisira depuis sa fiche
          toast.error(`Produit créé, mais le stock de départ n'a pas été enregistré : ${apiError(err)}`, { duration: 8000 })
        }
      }
      toast.success(editing ? 'Produit modifié' : 'Produit créé')
      onSaved?.(saved)
      onClose()
    } catch (err) {
      setLimitReached(err?.response?.data?.code === 'product_limit_reached')
      setError(apiError(err)); setSaving(false)
    }
  }

  const title = editing ? 'Modifier le produit' : 'Nouveau produit'

  return (
    <>
      {/* Tant que la gestion des catégories est ouverte par-dessus, Échap ne ferme pas la fiche */}
      <Modal isOpen={isOpen} onClose={categoriesOpen ? () => {} : onClose} title={title} size="lg">
        <form onSubmit={submit} noValidate>
          <div role="group" aria-label="Type" style={{ display: 'flex', background: '#E8EAED', borderRadius: 14, padding: 3, marginBottom: 16 }}>
            {[[true, 'Produit'], [false, 'Service']].map(([track, text]) => (
              <button key={text} type="button" onClick={() => setType(track)} aria-pressed={form.track_stock === track}
                style={{ flex: 1, padding: '9px 0', border: 'none', borderRadius: 11, cursor: 'pointer', fontSize: 16, background: form.track_stock === track ? '#fff' : 'transparent', color: form.track_stock === track ? '#000' : '#666', fontWeight: form.track_stock === track ? 600 : 400 }}>
                {text}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 14 }}>
            <button type="button" onClick={() => setPickerOpen(true)} title="Choisir une icône" style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer' }}>
              <ProductThumb product={thumb} size={92} radius={28} />
            </button>
            <div style={{ display: 'flex', gap: 14, marginTop: 8 }}>
              <button type="button" onClick={() => setPickerOpen(true)} style={linkButton(PRIMARY)}><Shapes size={14} /> {icon || hasPhoto ? "Changer l'icône" : 'Choisir une icône'}</button>
              {(icon || hasPhoto) && (
                <button type="button" onClick={() => { setIcon(null); setIconColor(null); if (product?.photo_url) setRemovePhoto(true) }} style={linkButton('#E53935')}>
                  <X size={13} /> Retirer
                </button>
              )}
            </div>
          </div>
          <IconPickerModal isOpen={pickerOpen} onClose={() => setPickerOpen(false)} icon={icon} color={iconColor}
            onPick={(name, color) => { setIcon(name); setIconColor(color); if (product?.photo_url) setRemovePhoto(true); setPickerOpen(false) }} />

          <div style={block}>
            <label style={label} htmlFor="product-name">{form.track_stock ? 'Nom du produit *' : 'Nom du service *'}</label>
            <input id="product-name" style={field} value={form.name} maxLength={150} onChange={set('name')} autoFocus
              placeholder={form.track_stock ? 'Ex. Sac de riz 25 kg' : 'Ex. Pose de carrelage'} />

            <div style={{ ...twoColumns, marginTop: 12 }}>
              <div>
                <label style={label} htmlFor="product-reference">Référence</label>
                <input id="product-reference" style={field} value={form.reference} maxLength={60} onChange={set('reference')} placeholder="Facultatif · ex. RIZ-25" />
              </div>
              <div>
                <span style={label}>Catégorie</span>
                <CustomSelect fontSize="16px" value={String(form.category_id || '')} onChange={(value) => setForm((f) => ({ ...f, category_id: value }))}
                  options={[{ value: '', label: 'Aucune' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]} />
                <button type="button" onClick={() => setCategoriesOpen(true)} style={{ ...linkButton(PRIMARY), marginTop: 6 }}>+ Ajouter ou gérer les catégories</button>
              </div>
            </div>

            <span style={{ ...label, marginTop: 12 }}>Fournisseur (facultatif)</span>
            <SupplierSelect value={form.supplier_id} current={product?.supplier} onPick={(s) => setForm((f) => ({ ...f, supplier_id: s?.id || '' }))} />

            <span style={{ ...label, marginTop: 12 }}>{form.track_stock ? 'Unité de vente' : 'Facturé par'}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {unitsFor(form.track_stock).map((u) => (
                <Chip key={u} selected={!otherUnit && form.unit === u} onClick={() => { setOtherUnit(false); setForm((f) => ({ ...f, unit: u })) }}>{u}</Chip>
              ))}
              <Chip selected={otherUnit} onClick={() => { setOtherUnit(true); setForm((f) => ({ ...f, unit: unitsFor(f.track_stock).includes(f.unit) ? '' : f.unit })) }}>Autre…</Chip>
            </div>
            {otherUnit && <input style={{ ...field, marginTop: 10 }} value={form.unit} maxLength={30} onChange={set('unit')} placeholder="Ex. boîte, rouleau, lot" aria-label="Autre unité" />}
          </div>

          <div style={block}>
            <div style={twoColumns}>
              {seeCost && <div>
                <label style={label} htmlFor="product-cost">Prix d'achat</label>
                <input id="product-cost" style={field} inputMode="decimal" value={form.purchase_price} onChange={set('purchase_price')} placeholder="0" />
              </div>}
              {seeSale && <div>
                <label style={label} htmlFor="product-sale">Prix de vente</label>
                <input id="product-sale" style={field} inputMode="decimal" value={form.sale_price} onChange={set('sale_price')} placeholder="0" />
              </div>}
            </div>
            {seeProfit && margin !== null && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 10, padding: '9px 12px', borderRadius: 10, background: margin < 0 ? '#FFEBEE' : '#E3F2FD', fontSize: 15, color: '#000' }}>
                <span>{margin < 0 ? 'Vous vendez à perte' : 'Bénéfice par unité'}</span>
                <strong style={{ color: margin < 0 ? '#C62828' : '#000' }}>{fmtMoney(margin)} · {Math.round((margin / sale) * 100)} %</strong>
              </div>
            )}
          </div>

          {form.track_stock && (
            <div style={block}>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#000', marginBottom: 4 }}>Conditionnements</div>
              <p style={{ ...hint, margin: '0 0 10px' }}>Achetez ou vendez en carton, en sac… Le stock reste compté en « {form.unit || 'pièce'} ». Exemple : 2 cartons de 24 {unitFor(24, form.unit || 'pièce')} retirent 48 {unitFor(48, form.unit || 'pièce')} du stock.</p>
              {packs.map((k, i) => {
                const update = (key) => (e) => setPacks((list) => list.map((x, j) => (j === i ? { ...x, [key]: e.target.value } : x)))
                return (
                  <div key={k.id ?? `new-${i}`} style={{ border: '1px solid #eef0f2', borderRadius: 12, padding: 12, marginBottom: 10 }}>
                    <div style={twoColumns}>
                      <div>
                        <label style={label} htmlFor={`pack-name-${i}`}>Nom</label>
                        <input id={`pack-name-${i}`} style={field} value={k.name} maxLength={40} onChange={update('name')} placeholder="Carton" />
                      </div>
                      <div>
                        <label style={label} htmlFor={`pack-factor-${i}`}>Contient ({form.unit || 'pièce'})</label>
                        <input id={`pack-factor-${i}`} style={field} inputMode="decimal" value={k.factor} onChange={update('factor')} placeholder="24" disabled={k.is_used} />
                      </div>
                      {seeCost && <div>
                        <label style={label} htmlFor={`pack-cost-${i}`}>Prix d'achat</label>
                        <input id={`pack-cost-${i}`} style={field} inputMode="decimal" value={k.purchase_price} onChange={update('purchase_price')} placeholder={parseNumber(k.factor) > 1 && cost ? String(cost * parseNumber(k.factor)) : '0'} />
                      </div>}
                      {seeSale && <div>
                        <label style={label} htmlFor={`pack-sale-${i}`}>Prix de vente</label>
                        <input id={`pack-sale-${i}`} style={field} inputMode="decimal" value={k.sale_price} onChange={update('sale_price')} placeholder={parseNumber(k.factor) > 1 && sale ? String(sale * parseNumber(k.factor)) : '0'} />
                      </div>}
                    </div>
                    {k.is_used
                      ? <p style={hint}>Déjà utilisé dans des factures ou des dépenses : son contenu ne peut plus changer.</p>
                      : <button type="button" onClick={() => setPacks((list) => list.filter((_, j) => j !== i))} style={{ ...linkButton('#E53935'), marginTop: 10 }}>Retirer</button>}
                  </div>
                )
              })}
              {packs.length < 8 && (
                <button type="button" onClick={() => setPacks((list) => [...list, { ...NEW_UNIT }])} style={linkButton(PRIMARY)}>+ Ajouter un conditionnement</button>
              )}
            </div>
          )}

          {form.track_stock && (
            <div style={block}>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#000', marginBottom: 10 }}>Stock</div>
              <div style={twoColumns}>
                {!editing && (
                  <div>
                    <label style={label} htmlFor="product-opening">Stock de départ</label>
                    <input id="product-opening" style={field} inputMode="decimal" value={form.opening_stock} onChange={set('opening_stock')} placeholder="0" />
                    <p style={hint}>Enregistré comme première entrée de stock.</p>
                  </div>
                )}
                <div>
                  <label style={label} htmlFor="product-min">Seuil d'alerte</label>
                  <input id="product-min" style={field} inputMode="decimal" value={form.min_stock} onChange={set('min_stock')} placeholder="0" />
                  <p style={hint}>À ce niveau, le produit passe en « Stock faible ».</p>
                </div>
              </div>
              {editing && <p style={hint}>La quantité en stock ne se modifie pas ici : elle évolue avec les entrées, sorties et ajustements.</p>}
            </div>
          )}

          {error && (
            <p role="alert" style={{ margin: '0 0 12px', fontSize: 15, color: '#E53935' }}>
              {error}
              {limitReached && <> <Link to="/subscription" style={{ color: PRIMARY, fontWeight: 600, textDecoration: 'underline' }}>Voir les offres</Link></>}
            </p>
          )}

          <button type="submit" disabled={saving}
            style={{ width: '100%', padding: 14, background: PRIMARY, color: '#fff', border: 'none', borderRadius: 25, fontSize: 17, fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Enregistrement…' : editing ? 'Enregistrer' : form.track_stock ? 'Créer le produit' : 'Créer le service'}
          </button>
        </form>
      </Modal>
      {isOpen && (
        <CategoriesModal isOpen={categoriesOpen} onClose={() => setCategoriesOpen(false)} canWrite onChanged={onCategoriesChanged} />
      )}
    </>
  )
}

const linkButton = (color) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, color, fontSize: 15, fontWeight: 600, cursor: 'pointer' })
