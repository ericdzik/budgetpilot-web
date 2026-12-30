import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useSearchParams, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { Plus, Trash2 } from 'lucide-react'
import api from '../config/api'
import useAuthStore from '../store/authStore'
import ProductPicker from '../components/stock/ProductPicker'
import LineUnitChips from '../components/stock/LineUnitChips'
import { documentUnit, fmtQty, productService, unitFor } from '../services/productService'
import useCelebrationStore from '../store/celebrationStore'
import useCurrencyStore, { ALL_CURRENCIES, formatAmount } from '../store/currencyStore'
import UserBadge from '../components/ui/UserBadge'
import FloatInput from '../components/ui/FloatInput'
import PhoneInputField from '../components/ui/PhoneInputField'
import CustomSelect from '../components/ui/CustomSelect'

const CURRENCY_OPTIONS = ALL_CURRENCIES.map(c => ({ value: c.code, label: `${c.code} - ${c.name} (${c.symbol})` }))

// ─── Constantes ───────────────────────────────────────────────────────────────

const CATEGORIES = ['Produits/Services', "Main d'oeuvre", 'Transport', 'Autres']
// La catégorie venue d'un produit ne reste pas quand la ligne s'en détache ; un choix fait à la main, si
const withoutProductCategory = (item) =>
  (item._product?.category?.name && item.category === item._product.category.name ? CATEGORIES[0] : item.category)
// Liste proposée : les catégories de base, puis celles du catalogue, et la valeur actuelle
const categoryOptions = (category, catalog) =>
  [...new Set([...CATEGORIES, ...catalog, ...(category ? [category] : [])])].map((c) => ({ value: c, label: c }))
const UNITS = ['unité', 'g', 'kg', 'T', 'ml', 'L', 'm', 'km', 'cm', 'm²', 'm³', '°C', 'h']
const PAYMENT_METHODS = ['Espèces', 'Virement', 'Chèque', 'Carte bancaire', 'Mobile Money']
const SECTORS = [
  'Agriculture', 'Commerce', 'Construction', 'Éducation', 'Énergie',
  'Finance', 'Industrie', 'Informatique', 'Santé', 'Services', 'Transport', 'Autre',
]

const PRIMARY = '#1E88E5'
const BG_PAGE = '#f4f6f8'
const BG_BLUE_LIGHT = '#e8f4ff'
const BG_WHITE = '#ffffff'

function newItem() {
  return {
    id: Date.now() + Math.random(),
    description: '',
    product_id: null,     // produit du catalogue (gestion de stock), facultatif
    unit_id: null,        // conditionnement choisi (carton…), null = unité de base du produit
    _product: null,       // résumé du produit choisi (affichage seulement)
    category: 'Produits/Services',
    forfait: false,
    unit: 'unité',
    quantity: '',
    unit_price: 0,
    total_price: 0,       // champ éditable — comme mobile
    discount_percent: 0,
    tax_percent: 0,
    _manualFields: [],    // ["qty","price","total"] — 2 derniers champs saisis
  }
}

// ─── Composant principal ──────────────────────────────────────────────────────

export default function DocumentFormPage() {
  const showMilestones = useCelebrationStore((s) => s.showMilestones)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { id } = useParams()
  const isEditing = !!id
  const { activeCurrency } = useCurrencyStore()

  // En mode édition, le type vient du document chargé
  const [type, setType] = useState(searchParams.get('type') === 'invoice' ? 'invoice' : 'quote')
  const isInvoice = type === 'invoice'
  const title = isEditing
    ? (isInvoice ? 'Modifier la facture' : 'Modifier le devis')
    : (isInvoice ? 'Créer une nouvelle facture' : 'Créer un nouveau devis')

  // ── Sync type depuis l'URL (Devis → Facture sans remontage du composant) ──
  useEffect(() => {
    if (!isEditing) {
      const urlType = searchParams.get('type') === 'invoice' ? 'invoice' : 'quote'
      setType(urlType)
    }
  }, [searchParams, isEditing])

  // ── Référence document ──
  const [refNumber, setRefNumber] = useState('')
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10))

  // ── Client ──
  const [clientName, setClientName] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [clientNif, setClientNif] = useState('')
  const [clientAddress, setClientAddress] = useState('')
  const [clientSector, setClientSector] = useState('')
  const [selectedClient, setSelectedClient] = useState(null) // { id, name, ... }
  // Catégories du catalogue de produits (absentes sans accès au catalogue : les choix de base suffisent)
  const [catalogCategories, setCatalogCategories] = useState([])
  useEffect(() => {
    productService.categories()
      .then((res) => setCatalogCategories((res.data.categories || []).map((c) => c.name)))
      .catch(() => {})
  }, [])

  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const suggestionsRef = useRef(null)

  // ── Items ──
  const [items, setItems] = useState([newItem()])

  // ── Devise du document ──
  const [docCurrency, setDocCurrency] = useState(activeCurrency)

  // ── Détails ──
  const [discountType, setDiscountType] = useState('percentage') // 'percentage' | 'fixed'
  const [discount, setDiscount] = useState(0)
  const [taxPercent, setTaxPercent] = useState(0)
  const [notes, setNotes] = useState('')
  const [showRib, setShowRib] = useState(false)
  const [docTitle, setDocTitle] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Espèces')

  // ── UI ──
  const [submitting, setSubmitting] = useState(false)

  // ── Chargement du prochain numéro OU du document existant ──
  useEffect(() => {
    if (isEditing) {
      // Mode édition : charger le document
      api.get(`/documents/${id}`).then(res => {
        const doc = res.data
        setType(doc.type)
        setRefNumber(doc.reference_number || '')
        setIssueDate(doc.issue_date?.slice(0, 10) || new Date().toISOString().slice(0, 10))
        setDocCurrency(doc.currency || activeCurrency)
        setPaymentMethod(doc.payment_method || 'Espèces')
        setDiscount(doc.discount_percent || 0)
        setDiscountType(doc.discount_type || 'percentage')
        setTaxPercent(doc.tax_percent || 0)
        setNotes(doc.notes || '')
        setShowRib(!!doc.show_rib)
        setDocTitle(doc.title || '')
        // Client
        const client = doc.client
        if (client) {
          setSelectedClient(client)
          setClientName(client.name || '')
          setClientPhone(client.phone || '')
          setClientEmail(client.email || '')
          setClientNif(client.registration_number || '')
          setClientAddress(client.address || '')
          setClientSector(client.sector || '')
        }
        // Items
        if (doc.items && doc.items.length > 0) {
          setItems(doc.items.map(it => {
            const qty   = Number(it.quantity)   || 1
            const price = Number(it.unit_price)  || 0
            const baseHT = qty * price

            // Le backend ne stocke pas discount_percent par item — on le recalcule
            // depuis discount_amount (qui lui est bien stocké)
            const discAmt = Number(it.discount_amount) || 0
            const discPct = baseHT > 0 ? Math.round((discAmt / baseHT) * 100 * 100) / 100 : 0

            // tax_percent n'est pas stocké par item — on l'initialise à 0
            const taxPct = Number(it.tax_percent) || 0

            return {
              id: it.id || Date.now() + Math.random(),
              product_id: it.product_id || null,
              unit_id: it.unit_id || null,
              _product: it.product_id ? { id: it.product_id, name: it.product?.name, ...(it.product || {}) } : null,
              description: it.description || '',
              category: it.category || 'Produits/Services',
              forfait: false,
              unit: it.unit || 'unité',
              quantity: qty,
              unit_price: price,
              total_price: baseHT,
              discount_percent: discPct,
              tax_percent: taxPct,
              _manualFields: ['qty', 'price'],
            }
          }))
        }
      }).catch(() => toast.error('Impossible de charger le document'))
    } else {
      // Mode création : réinitialiser le formulaire une seule fois au montage
      setRefNumber('')
      setIssueDate(new Date().toISOString().slice(0, 10))
      setClientName(''); setClientPhone(''); setClientEmail('')
      setClientNif(''); setClientAddress(''); setClientSector('')
      setSelectedClient(null)
      setItems([newItem()])
      setDiscount(0); setTaxPercent(0); setNotes(''); setShowRib(false)
      setDocTitle('')
      setPaymentMethod('Espèces'); setDiscountType('percentage')

      // Pré-remplissage depuis la fiche client (client_id dans l'URL)
      const clientId = searchParams.get('client_id')
      if (clientId) {
        api.get(`/clients/${clientId}`)
          .then(res => {
            const c = res.data?.client ?? res.data
            if (c) {
              setSelectedClient(c)
              setClientName(c.name ?? '')
              setClientPhone(c.phone ?? '')
              setClientEmail(c.email ?? '')
              setClientNif(c.registration_number ?? c.nif ?? '')
              setClientAddress(c.address ?? '')
              setClientSector(c.sector ?? '')
            }
          })
          .catch(() => {})
      }
    }
  }, [id, isEditing]) // ← type retiré des dépendances pour éviter le reset au changement de type

  // ── Chargement du numéro de référence quand le type change (création uniquement) ──
  useEffect(() => {
    if (!isEditing) {
      api.get(`/documents/next-number?type=${type}`)
        .then((res) => setRefNumber(res.data?.number ?? res.data?.next_number ?? ''))
        .catch(() => {})
    }
  }, [type, isEditing])

  // ── Fermer suggestions au clic extérieur ──
  useEffect(() => {
    function handleClick(e) {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // ── Autocomplétion client — logique identique au mobile ──
  // Charge tous les contacts unifiés au montage, filtre localement à chaque frappe
  const [allClients, setAllClients] = useState([])

  useEffect(() => {
    api.get('/contacts')
      .then(res => {
        // /contacts retourne { contacts: [...] }
        const list = res.data?.contacts ?? res.data?.data ?? res.data ?? []
        setAllClients(Array.isArray(list) ? list : [])
      })
      .catch(() => {})
  }, [])

  const searchClients = useCallback((q) => {
    if (!q || q.length < 1) { setSuggestions([]); setShowSuggestions(false); return }
    const lower = q.toLowerCase()
    const filtered = allClients
      .filter(c => (c.name || '').toLowerCase().includes(lower))
      .slice(0, 5)
    setSuggestions(filtered)
    setShowSuggestions(filtered.length > 0)
  }, [allClients])

  const handleClientNameChange = (e) => {
    const val = e.target.value
    setClientName(val)
    setSelectedClient(null)
    searchClients(val)
  }

  const handleSelectSuggestion = (c) => {
    setSelectedClient(c)
    setClientName(c.name ?? '')
    setClientPhone(c.phone ?? '')
    setClientEmail(c.email ?? '')
    setClientNif(c.registration_number ?? c.nif ?? c.registration ?? c.tax_number ?? '')
    setClientAddress(c.address ?? '')
    setClientSector(c.sector ?? '')
    setShowSuggestions(false)
    setSuggestions([])
  }

  // ── Gestion des items ──
  const updateItem = (id, field, value) => {
    setItems((prev) => prev.map((it) => {
      if (it.id !== id) return it

      let updated = { ...it, [field]: value }

      // ── Logique FORFAIT toggle ──
      if (field === 'forfait') {
        if (value) {
          updated.quantity   = 1
          updated._manualFields = []
          // Si un prix existe déjà, synchroniser le total
          if (Number(updated.unit_price) > 0) {
            updated.total_price = Number(updated.unit_price)
          }
        } else {
          updated.quantity   = 0
          updated.total_price = 0
          updated._manualFields = []
        }
        return updated
      }

      // ── MODE FORFAIT actif : Prix ↔ Total se synchronisent 1:1 ──
      if (updated.forfait) {
        if (field === 'unit_price') {
          updated.total_price = Number(value)
        } else if (field === 'total_price') {
          updated.unit_price = Number(value)
        }
        return updated
      }

      // ── MODE NORMAL : Système des 2 champs actifs ──
      if (field === 'quantity' || field === 'unit_price' || field === 'total_price') {
        // 1. Enregistrer le champ comme saisi manuellement
        const fieldKey = field === 'unit_price' ? 'price'
                       : field === 'total_price' ? 'total'
                       : 'qty'
        const manual = updated._manualFields.filter(f => f !== fieldKey)
        manual.push(fieldKey)
        if (manual.length > 2) manual.shift()
        updated._manualFields = manual

        // 2. Lire les valeurs courantes (après mise à jour du champ actif)
        const qty   = Number(updated.quantity)
        const price = Number(updated.unit_price)
        const total = Number(updated.total_price)

        // 3. Calculer le 3ème champ à partir des 2 saisis
        if (manual.length === 2) {
          const hasQty   = manual.includes('qty')
          const hasPrice = manual.includes('price')
          const hasTotal = manual.includes('total')

          if (hasQty && hasPrice) {
            // Total = Qté × Prix
            updated.total_price = qty * price
          } else if (hasQty && hasTotal) {
            // Prix = Total / Qté
            updated.unit_price = qty > 0 ? Math.round((total / qty) * 100) / 100 : 0
          } else if (hasPrice && hasTotal) {
            // Qté = Total / Prix
            updated.quantity = price > 0 ? Math.round((total / price) * 100) / 100 : 0
          }
        } else {
          // 1 seul champ saisi : calculer le total si possible
          if (fieldKey !== 'total') {
            const q = Number(updated.quantity)
            const p = Number(updated.unit_price)
            if (q > 0 && p > 0) updated.total_price = q * p
          }
        }
      }

      return updated
    }))
  }

  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id))
  }

  // Produit du catalogue choisi sur une ligne : description, unité et prix se remplissent (la ligne reste modifiable)
  const applyProduct = (itemId, product) => setItems((prev) => prev.map((it) => {
    if (it.id !== itemId) return it
    const qty = Number(it.quantity) > 0 ? Number(it.quantity) : 1
    const price = Number(product.sale_price) || 0
    return {
      ...it, product_id: product.id, unit_id: null, _product: product, description: product.name,
      category: product.category?.name || withoutProductCategory(it),
      unit: documentUnit(product.unit), forfait: false, quantity: qty, unit_price: price, total_price: qty * price,
      _manualFields: ['qty', 'price'],
    }
  }))
  // Conditionnement choisi (carton…) : le prix proposé est celui du conditionnement, ou celui de l'unité × son contenu
  const applyUnit = (itemId, unit) => setItems((prev) => prev.map((it) => {
    if (it.id !== itemId) return it
    const base = Number(it._product?.sale_price) || 0
    const price = unit ? (Number(unit.sale_price) || base * Number(unit.factor)) : base
    const qty = Number(it.quantity) > 0 ? Number(it.quantity) : 1
    return { ...it, unit_id: unit?.id || null, unit_price: price, total_price: qty * price, _manualFields: ['qty', 'price'] }
  }))
  const unlinkProduct = (itemId) => setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, product_id: null, unit_id: null, _product: null, category: withoutProductCategory(it) } : it)))

  const addItem = () => setItems((prev) => [...prev, newItem()])

  // ── Calculs — logique identique au mobile ──

  // base HT par item (qty × prix, synchronisé par updateItem)
  const itemBase = (it) =>
    Number(it.total_price) || (Number(it.quantity) * Number(it.unit_price))

  // Remise par item : appliquée sur la base HT
  const itemDiscountAmount = (it) =>
    itemBase(it) * (Number(it.discount_percent) / 100)

  // Taxe par item : appliquée sur (base - remise item)
  const itemTaxAmount = (it) => {
    const afterDisc = itemBase(it) - itemDiscountAmount(it)
    return afterDisc * (Number(it.tax_percent) / 100)
  }

  // Total net par item (après remise et taxe item)
  const itemTotal = (it) => {
    const base = itemBase(it)
    const disc = itemDiscountAmount(it)
    const tax  = itemTaxAmount(it)
    return Math.round((base - disc + tax) * 100) / 100
  }

  // Sous-total = somme des bases HT brutes (avant remise/taxe)
  const subtotal = items.reduce((acc, it) => acc + itemBase(it), 0)

  // Somme des remises par item
  const totalItemDiscounts = items.reduce((acc, it) => acc + itemDiscountAmount(it), 0)

  // Somme des taxes par item
  const totalItemTaxes = items.reduce((acc, it) => acc + itemTaxAmount(it), 0)

  // Remise globale — appliquée sur (subtotal - totalItemDiscounts), comme mobile
  const subtotalAfterItemDiscounts = subtotal - totalItemDiscounts
  const globalDiscountAmount = discountType === 'percentage'
    ? subtotalAfterItemDiscounts * (Number(discount) / 100)
    : Number(discount)

  // Taxe globale — appliquée sur (subtotal - totalItemDiscounts - globalDiscount), comme mobile
  const globalTaxAmount =
    (subtotalAfterItemDiscounts - globalDiscountAmount) * (Number(taxPercent) / 100)

  // Totaux affichés dans le récap
  const discountAmount = globalDiscountAmount + totalItemDiscounts
  const taxAmount      = globalTaxAmount + totalItemTaxes
  const total          = subtotal - discountAmount + taxAmount

  const fmt = (n) => Number(n).toLocaleString('fr-FR').replace(/\s/g, '.')

  // ── Réinitialisation ──
  const handleReset = () => {
    setClientName(''); setClientPhone(''); setClientEmail('')
    setClientNif(''); setClientAddress(''); setClientSector('')
    setSelectedClient(null)
    setItems([newItem()])
    setDiscount(0); setTaxPercent(0); setNotes(''); setShowRib(false)
    setDocTitle('')
    setPaymentMethod('Espèces')
    setDiscountType('percentage')
  }

  // ── Soumission ──
  const handleSubmit = async () => {
    if (!clientName.trim()) { toast.error('Le nom du client est obligatoire'); return }
    if (!selectedClient && !clientPhone.trim()) {
      toast.error('Le numéro de téléphone est obligatoire')
      return
    }
    if (!selectedClient && clientPhone.trim()) {
      const digits = clientPhone.replace(/\D/g, '')
      if (digits.length < 8) {
        toast.error('Le numéro de téléphone doit contenir au moins 8 chiffres')
        return
      }
    }
    for (const it of items) {
      if (!it.description.trim()) { toast.error('Chaque item doit avoir un intitulé'); return }
      if (!it.forfait && (!it.quantity || Number(it.quantity) <= 0)) { toast.error('La quantité doit être > 0'); return }
      if (it.unit_price === '' || Number(it.unit_price) < 0) { toast.error('Le prix unitaire est invalide'); return }
    }

    setSubmitting(true)
    try {
      let clientId = selectedClient?.id ?? null

      if (!clientId) {
        // Chercher d'abord un client existant avec le même téléphone (dédoublonnage)
        const phoneDigits = clientPhone.trim().replace(/\D/g, '')
        const existing = phoneDigits.length >= 6
          ? allClients.find(c => c.phone?.replace(/\D/g, '') === phoneDigits)
          : null

        if (existing) {
          clientId = existing.id
        } else {
          const clientRes = await api.post('/clients', {
            name: clientName.trim(),
            phone: clientPhone.trim() || '',
            email: clientEmail.trim() || null,
            registration_number: clientNif.trim() || null,
            address: clientAddress.trim() || null,
            sector: clientSector || null,
          })
          clientId = clientRes.data?.client?.id ?? clientRes.data?.data?.id ?? clientRes.data?.id
          if (!clientId) throw new Error('Impossible de récupérer l\'ID du client créé')
          // Ajouter le nouveau client à la liste locale pour éviter d'autres doublons dans la même session
          setAllClients(prev => [...prev, { id: clientId, name: clientName.trim(), phone: clientPhone.trim() }])
        }
      }

      const payload = {
        client_id: clientId,
        type,
        status: 'sent',
        issue_date: issueDate,
        currency: docCurrency,
        discount_percent: Number(discount),
        discount_type: discountType,
        tax_percent: Number(taxPercent),
        notes: notes.trim() || null,
        show_rib: showRib,
        title: docTitle.trim() || null,
        ...(isInvoice ? { payment_method: paymentMethod } : {}),
        items: items.map((it) => ({
          product_id: it.product_id || null,
          unit_id: it.product_id ? (it.unit_id || null) : null,
          description: it.description.trim(),
          category: it.category,
          forfait: it.forfait,
          quantity: it.forfait ? 1 : Number(it.quantity),
          unit: it.unit,
          unit_price: Number(it.unit_price),
          discount_percent: Number(it.discount_percent),
          discount_type: 'percentage',
          discount_amount: itemDiscountAmount(it),
          tax_percent: Number(it.tax_percent),
          tax_amount: itemTaxAmount(it),
          total: itemTotal(it),
        })),
      }

      // Jalons gamification renvoyés par l'API (première facture, paliers...)
      const { data } = isEditing
        ? await api.put(`/documents/${id}`, payload)
        : await api.post('/documents', payload)
      toast.success(isEditing
        ? (isInvoice ? 'Facture modifiée' : 'Devis modifié')
        : (isInvoice ? 'Facture créée avec succès' : 'Devis créé avec succès'))
      showMilestones(data?.milestones)
      navigate('/history?tab=' + (isInvoice ? 'invoices' : 'quotes'))
    } catch (err) {
      const msg = err.response?.data?.message ?? 'Une erreur est survenue'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  // ─── Styles partagés ──────────────────────────────────────────────────────

  const inputStyle = {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '10px',
    border: '1px solid #e0e0e0',
    backgroundColor: BG_WHITE,
    fontSize: '14px',
    color: '#111',
    outline: 'none',
    boxSizing: 'border-box',
  }

  const labelStyle = {
    fontSize: '12px',
    fontWeight: '500',
    color: '#888',
    marginBottom: '4px',
    display: 'block',
  }

  const sectionTitle = {
    fontSize: '18px',
    fontWeight: '700',
    color: '#111',
    margin: '0 0 16px 0',
  }

  const selectStyle = {
    ...inputStyle,
    appearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%231E88E5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 12px center',
    paddingRight: '32px',
    cursor: 'pointer',
  }

  const { user } = useAuthStore()
  // isPro géré par UserBadge

  // ─── Rendu ────────────────────────────────────────────────────────────────

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>

      {/* ── Header + Numéro — fond blanc (hérite du main) ── */}
      <div style={{ padding: '18px 28px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <h1 style={{ fontSize: '28px', fontWeight: '700', color: '#111', margin: 0 }}>{title}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <UserBadge size={48} />
          </div>
        </div>
        {/* Numéro + Date */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ fontSize: '36px', fontWeight: '800', color: '#111', letterSpacing: '-1px' }}>
            #{refNumber || (isInvoice ? 'FC-001' : 'DV-001')}
          </div>
          <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)}
            style={{ ...inputStyle, width: '180px' }} />
          <div style={{ minWidth: '200px' }}>
            <CustomSelect
              value={docCurrency}
              onChange={setDocCurrency}
              options={CURRENCY_OPTIONS}
            />
          </div>
        </div>
      </div>

      {/* ── Corps scrollable — fond gris avec marge latérale ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 28px 40px', backgroundColor: BG_PAGE, borderRadius: '16px 16px 0 0', margin: '0 16px' }}>

        {/* Informations client */}
        <div style={{ marginBottom: '28px', overflow: 'visible' }}>
          <p style={sectionTitle}>Informations client</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div style={{ position: 'relative', zIndex: 50 }} ref={suggestionsRef}>
              <FloatInput
                placeholder="Nom du client"
                required
                value={clientName}
                onChange={handleClientNameChange}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                style={inputStyle}
              />
              {showSuggestions && suggestions.length > 0 && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0,
                  zIndex: 9999,
                  backgroundColor: '#fff', border: '1px solid #e0e0e0',
                  borderRadius: '10px', boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                  maxHeight: '200px', overflowY: 'auto', marginTop: '4px',
                }}>
                  {suggestions.map((c, idx) => (
                    <div key={c.id ?? idx} onMouseDown={() => handleSelectSuggestion(c)}
                      style={{ padding: '10px 14px', cursor: 'pointer', fontSize: '14px', borderBottom: '1px solid #f5f5f5' }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = BG_BLUE_LIGHT}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#fff'}>
                      <span style={{ fontWeight: '600' }}>{c.name}</span>
                      {c.phone && <span style={{ color: '#888', marginLeft: '8px', fontSize: '12px' }}>{c.phone}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <input type="email" placeholder="Adresse e-mail" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} style={inputStyle} />
            <div style={{ height: '42px', boxSizing: 'border-box' }}>
              <PhoneInputField value={clientPhone} onChange={setClientPhone} label="" />
            </div>
            <div>
              <input type="text" placeholder="NIF (Numéro d'immatriculation)" value={clientNif} onChange={(e) => setClientNif(e.target.value)} style={inputStyle} />
            </div>
            <input type="text" placeholder="Adresse" value={clientAddress} onChange={(e) => setClientAddress(e.target.value)} style={inputStyle} />
            <CustomSelect
              value={clientSector}
              onChange={setClientSector}
              options={[...SECTORS.map(s => ({ value: s, label: s }))]}
              placeholder="Secteur d'activité"
            />
          </div>
        </div>

        {/* Produits ou services */}
        <div style={{ marginBottom: '28px' }}>
          <p style={sectionTitle}>Produits ou services</p>

          {/* Titre du document */}
          <div style={{ marginBottom: '16px' }}>
            <input
              type="text"
              placeholder={isInvoice ? 'Titre de la facture' : 'Titre du devis'}
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              style={{
                ...inputStyle,
                fontSize: '16px',
                fontWeight: '500',
                padding: '12px 16px',
              }}
            />
          </div>

          {items.map((it, idx) => (
            <div key={it.id} style={{ backgroundColor: BG_WHITE, borderRadius: '14px', padding: '16px 20px', marginBottom: '12px', border: '1px solid #e8eaed' }}>
              {/* En-tête item */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                <span style={{ fontSize: '15px', fontWeight: '700', color: '#111' }}>Élément #{idx + 1}</span>
                <button onClick={() => setItems(prev => [...prev, { ...it, id: Date.now() + Math.random() }])}
                  style={{ background: 'none', border: '1px solid #e0e0e0', borderRadius: '6px', width: 24, height: 24, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px' }}>⧉</button>
                <button onClick={() => removeItem(it.id)} disabled={items.length === 1}
                  style={{ background: 'none', border: '1px solid #e0e0e0', borderRadius: '6px', width: 24, height: 24, cursor: items.length === 1 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: items.length === 1 ? '#ccc' : '#e53935' }}>
                  <Trash2 size={13} />
                </button>
              </div>

              {/* Ligne 1 : Intitulé | Catégorie | Forfait — alignés en haut : le choix du catalogue ajoute des lignes sous l'intitulé */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: '12px', marginBottom: '12px', alignItems: 'start' }}>
                <div>
                  <label style={labelStyle}>Intitulé <span style={{ color: 'red' }}>*</span></label>
                  <input type="text" placeholder="Description du produit/service"
                    value={it.description} onChange={(e) => updateItem(it.id, 'description', e.target.value)} style={inputStyle} />
                  <ProductPicker linked={it._product} onPick={(p) => applyProduct(it.id, p)} onUnlink={() => unlinkProduct(it.id)} />
                  <LineUnitChips product={it._product} unitId={it.unit_id} onChange={(u) => applyUnit(it.id, u)} />
                  {isInvoice && it._product?.track_stock && Number(it.quantity) * (Number(it._product.units?.find((u) => u.id === it.unit_id)?.factor) || 1) > Number(it._product.stock_quantity) && (
                    <p style={{ margin: '6px 0 0', fontSize: 12, color: '#E65100' }}>
                      Stock insuffisant : il reste {fmtQty(it._product.stock_quantity)} {unitFor(it._product.stock_quantity, it._product.unit)}. La facture reste possible.
                    </p>
                  )}
                </div>
                <div>
                  <label style={labelStyle}>Catégorie</label>
                  <CustomSelect
                    value={it.category}
                    onChange={(val) => updateItem(it.id, 'category', val)}
                    options={categoryOptions(it.category, catalogCategories)}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Forfait</label>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 0', cursor: 'pointer' }}
                    onClick={() => updateItem(it.id, 'forfait', !it.forfait)}
                  >
                    {/* Checkbox personnalisée bleue — comme mobile */}
                    <div style={{
                      width: 20, height: 20, borderRadius: '50%',
                      border: `2px solid ${it.forfait ? PRIMARY : '#aaa'}`,
                      backgroundColor: it.forfait ? PRIMARY : 'transparent',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0, transition: 'all 0.15s',
                    }}>
                      {it.forfait && (
                        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <span style={{
                      fontSize: '14px',
                      color: it.forfait ? PRIMARY : '#555',
                      fontWeight: it.forfait ? '600' : 'normal',
                      userSelect: 'none',
                    }}>
                      Oui
                    </span>
                  </div>
                </div>
              </div>

              {/* Ligne 2 : Unité | Quantité | Prix | Montant */}
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr 1fr 1.5fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={labelStyle}>Unité</label>
                  <CustomSelect
                    value={it.unit}
                    onChange={(val) => updateItem(it.id, 'unit', val)}
                    options={UNITS.map(u => ({ value: u, label: u }))}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Quantité <span style={{ color: 'red' }}>*</span></label>
                  <input
                    type="number" min="0" placeholder="0"
                    value={it.forfait ? 1 : (Number(it.quantity) || '')}
                    disabled={it.forfait}
                    onChange={(e) => updateItem(it.id, 'quantity', e.target.value)}
                    style={{
                      ...inputStyle,
                      backgroundColor: it.forfait ? '#f0f0f0' : inputStyle.backgroundColor,
                      color: it.forfait ? '#aaa' : inputStyle.color,
                      cursor: it.forfait ? 'not-allowed' : 'text',
                    }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Prix <span style={{ color: 'red' }}>*</span></label>
                  <input type="number" min="0" placeholder="0" value={Number(it.unit_price) || ''}
                    onChange={(e) => updateItem(it.id, 'unit_price', e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Montant <span style={{ color: 'red' }}>*</span></label>
                  <input
                    type="number" min="0" placeholder="0"
                    value={Number(it.total_price) || ''}
                    onChange={(e) => updateItem(it.id, 'total_price', e.target.value)}
                    style={{ ...inputStyle, fontWeight: '600' }}
                  />
                </div>
              </div>

              {/* Ligne 3 : Remise | Taxe */}
              <div style={{ display: 'grid', gridTemplateColumns: '120px 120px', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Remise (%)</label>
                  <input type="number" min="0" max="100" placeholder="0" value={Number(it.discount_percent) || ''}
                    onChange={(e) => updateItem(it.id, 'discount_percent', e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Taxe (%)</label>
                  <input type="number" min="0" max="100" placeholder="0" value={Number(it.tax_percent) || ''}
                    onChange={(e) => updateItem(it.id, 'tax_percent', e.target.value)} style={inputStyle} />
                </div>
              </div>

              {/* Mini-récap par article — visible seulement si remise ou taxe > 0 */}
              {(Number(it.discount_percent) > 0 || Number(it.tax_percent) > 0) && (() => {
                const base = itemBase(it)
                const disc = itemDiscountAmount(it)
                const tax  = itemTaxAmount(it)
                const net  = itemTotal(it)
                return (
                  <div style={{
                    marginTop: '10px',
                    backgroundColor: BG_BLUE_LIGHT,
                    borderRadius: '10px',
                    padding: '10px 14px',
                    display: 'flex',
                    gap: '20px',
                    flexWrap: 'wrap',
                    fontSize: '12px',
                    color: '#555',
                  }}>
                    <span>Base HT : <strong style={{ color: '#111' }}>{fmt(base)}</strong></span>
                    {disc > 0 && (
                      <span style={{ color: '#2196F3' }}>
                        Remise : <strong>- {fmt(Math.round(disc * 100) / 100)}</strong>
                      </span>
                    )}
                    {tax > 0 && (
                      <span style={{ color: '#2196F3' }}>
                        Taxe : <strong>+ {fmt(Math.round(tax * 100) / 100)}</strong>
                      </span>
                    )}
                    <span style={{ marginLeft: 'auto', fontWeight: '700', color: '#111', fontSize: '13px' }}>
                      Net : {fmt(net)}
                    </span>
                  </div>
                )
              })()}
            </div>
          ))}

          {/* Bouton Ajouter centré */}
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
            <button onClick={addItem} style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: PRIMARY, color: '#fff', border: 'none', borderRadius: '25px', padding: '12px 28px', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}>
              <Plus size={18} /> Ajouter un élément
            </button>
          </div>
        </div>

        {/* Détails */}
        <div style={{ marginBottom: '28px' }}>
          <p style={sectionTitle}>Détails</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>

            {/* Col 1 — remise globale, taxe globale, paiement */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Sélecteur type remise — vide la valeur si on change, comme mobile */}
              <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                {[{ value: 'percentage', label: '%' }, { value: 'fixed', label: docCurrency }].map((opt) => (
                  <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '14px' }}>
                    <input type="radio" name="discountType" value={opt.value}
                      checked={discountType === opt.value}
                      onChange={() => { setDiscountType(opt.value); setDiscount(0) }}
                      style={{ accentColor: PRIMARY, width: 16, height: 16 }} />
                    {opt.label}
                  </label>
                ))}
              </div>
              <div>
                <label style={labelStyle}>
                  Remise globale {discountType === 'percentage' ? '(%)' : `(${docCurrency})`}
                </label>
                <input
                  type="number" min="0"
                  max={discountType === 'percentage' ? 100 : undefined}
                  placeholder={discountType === 'percentage' ? 'ex: 10' : 'ex: 5000'}
                  value={Number(discount) || ''}
                  onChange={(e) => {
                    let val = Number(e.target.value)
                    if (discountType === 'percentage' && val > 100) val = 100
                    setDiscount(val)
                  }}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Taxe globale (%)</label>
                <input
                  type="number" min="0" max="100"
                  placeholder="ex: 18"
                  value={Number(taxPercent) || ''}
                  onChange={(e) => {
                    let val = Number(e.target.value)
                    if (val > 100) val = 100
                    setTaxPercent(val)
                  }}
                  style={inputStyle}
                />
              </div>
              {isInvoice && (
                <div>
                  <label style={labelStyle}>Méthode de paiement</label>
                  <CustomSelect
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    options={PAYMENT_METHODS.map(m => ({ value: m, label: m }))}
                  />
                </div>
              )}
            </div>

            {/* Col 2 — Récapitulatif avec même structure que mobile */}
            <div style={{ backgroundColor: BG_BLUE_LIGHT, borderRadius: '14px', padding: '16px 20px' }}>
              {/* Sous-total brut */}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #d0e8ff', fontSize: '14px', color: '#444' }}>
                <span>Sous-total</span>
                <span>{fmt(subtotal)}</span>
              </div>
              {/* Remises par item — affichées seulement si > 0 */}
              {totalItemDiscounts > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #d0e8ff', fontSize: '13px', color: '#888' }}>
                  <span>Remise(s) article</span>
                  <span>- {fmt(totalItemDiscounts)}</span>
                </div>
              )}
              {/* Remise globale — affichée seulement si > 0 */}
              {globalDiscountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #d0e8ff', fontSize: '13px', color: '#888' }}>
                  <span>Remise globale</span>
                  <span>- {fmt(globalDiscountAmount)}</span>
                </div>
              )}
              {/* Total remises */}
              {discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #d0e8ff', fontSize: '14px', color: '#444' }}>
                  <span>Total remises</span>
                  <span>- {fmt(discountAmount)}</span>
                </div>
              )}
              {/* Taxes par item — affichées seulement si > 0 */}
              {totalItemTaxes > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #d0e8ff', fontSize: '13px', color: '#888' }}>
                  <span>Taxe(s) article</span>
                  <span>+ {fmt(totalItemTaxes)}</span>
                </div>
              )}
              {/* Taxe globale — affichée seulement si > 0 */}
              {globalTaxAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #d0e8ff', fontSize: '13px', color: '#888' }}>
                  <span>Taxe globale</span>
                  <span>+ {fmt(globalTaxAmount)}</span>
                </div>
              )}
              {/* Total taxes */}
              {taxAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #d0e8ff', fontSize: '14px', color: '#444' }}>
                  <span>Total taxes</span>
                  <span>+ {fmt(taxAmount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 0', fontSize: '16px', fontWeight: '800', color: '#111' }}>
                <span>Total ({docCurrency})</span>
                <span>{formatAmount(total, docCurrency)}</span>
              </div>
            </div>

            {/* Col 3 : Description */}
            <div>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#111', marginBottom: '8px', display: 'block' }}>Ajouter une description</label>
              <textarea placeholder="Ajouter une note ou une remarque" value={notes}
                onChange={(e) => setNotes(e.target.value)} rows={6} maxLength={250}
                style={{ ...inputStyle, backgroundColor: BG_BLUE_LIGHT, resize: 'vertical', fontFamily: 'inherit', lineHeight: '1.5' }} />
              <div style={{ textAlign: 'right', fontSize: '12px', color: '#666', marginTop: '4px' }}>{notes.length}/250</div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px', fontSize: '14px', color: '#111', cursor: 'pointer' }}>
                <input type="checkbox" checked={showRib} onChange={(e) => setShowRib(e.target.checked)} />
                Afficher le RIB sur ce document
              </label>
              {showRib && !user?.rib && (
                <div style={{ fontSize: '12px', color: '#B26A00', marginTop: '4px' }}>
                  Aucun RIB enregistré : ajoutez-le dans « Informations entreprise ».
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Boutons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '20px' }}>
          <button onClick={handleReset} style={{ background: 'none', border: 'none', color: '#888', fontSize: '14px', textDecoration: 'underline', cursor: 'pointer' }}>
            Réinitialiser
          </button>
          <button onClick={handleSubmit} disabled={submitting} style={{ backgroundColor: submitting ? '#90caf9' : PRIMARY, color: '#fff', border: 'none', borderRadius: '25px', padding: '12px 36px', fontSize: '15px', fontWeight: '700', cursor: submitting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {submitting ? <><div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />Validation...</> : 'Valider'}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { opacity: 1; }
      `}</style>
    </div>
  )
}
