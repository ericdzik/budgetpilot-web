import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { Search, AlertTriangle } from 'lucide-react'
import { adminService } from '../../services/adminService'

// Espace « Activation » du compte dev : chercher un compte, voir l'effet de
// l'activation avant de la confirmer, et garder la trace de ce qui a été fait.

const BLUE = '#1E88E5'
const PLANS = { pro: 'Pro', basic: 'Basic' }
const CYCLES = { monthly: '1 mois', '3months': '3 mois', yearly: '1 an' }
const ALL_CYCLES = { ...CYCLES, welcome: 'Bienvenue' }
const PLAN_NAMES = { ...PLANS, freemium: 'Gratuit' }
const MODES = {
  now: "L'offre démarre maintenant.",
  extend: 'La durée s’ajoute à celle qui reste : aucun jour perdu.',
  schedule: "L'offre actuelle continue. La nouvelle démarrera à sa fin.",
}

const card = { backgroundColor: '#fff', borderRadius: 16, border: '1px solid #ebebeb', padding: 20, marginBottom: 16 }
const labelStyle = { display: 'block', fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6 }
const input = {
  boxSizing: 'border-box', width: '100%', padding: '10px 12px', fontSize: 14, borderRadius: 10,
  border: '1px solid #dcdcdc', outline: 'none', fontFamily: 'inherit', backgroundColor: '#fff',
}
const button = (disabled, color = BLUE) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '11px 20px', fontSize: 14,
  fontWeight: 600, borderRadius: 10, border: 'none', color: '#fff', cursor: disabled ? 'not-allowed' : 'pointer',
  backgroundColor: disabled ? '#9bbfe3' : color,
})

const date = (s) => (s ? new Date(s).toLocaleDateString('fr-FR') : '—')
const money = (n) => `${Number(n).toLocaleString('fr-FR')} F`
const errorMessage = (e, fallback) =>
  Object.values(e.response?.data?.errors ?? {})[0]?.[0] || e.response?.data?.message || fallback

function Choice({ options, value, onChange, name }) {
  return (
    <div role="radiogroup" aria-label={name} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {Object.entries(options).map(([key, text]) => {
        const active = key === value
        return (
          <button key={key} type="button" role="radio" aria-checked={active} onClick={() => onChange(key)} style={{
            padding: '8px 16px', borderRadius: 50, fontSize: 13, cursor: 'pointer',
            border: `1px solid ${active ? BLUE : '#dcdcdc'}`, backgroundColor: active ? '#E3F2FD' : '#fff',
            color: active ? BLUE : '#444', fontWeight: active ? 600 : 400,
          }}>{text}</button>
        )
      })}
    </div>
  )
}

export default function AdminActivationPage() {
  const [query, setQuery] = useState('')
  const [account, setAccount] = useState(null)
  const [plan, setPlan] = useState('pro')
  const [cycle, setCycle] = useState('monthly')
  const [kind, setKind] = useState('paid')
  const [amountInput, setAmount] = useState(null)
  const [reason, setReason] = useState('')
  const [commission, setCommission] = useState(false)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState('')
  const [history, setHistory] = useState([])

  // null = montant non modifié : le prix catalogue de l'aperçu est proposé
  const amount = amountInput ?? String(preview?.catalog_price ?? '')

  const loadHistory = () =>
    adminService.getManualActivations().then(({ data }) => setHistory(data.activations)).catch(() => {})
  useEffect(() => { loadHistory() }, [])

  // Tout changement de compte, d'offre ou de durée annule l'aperçu confirmé
  const resetPreview = () => { setPreview(null); setAmount(null); setCommission(false) }

  const search = async (e) => {
    e.preventDefault()
    if (!query.trim()) return
    setBusy('search')
    setAccount(null)
    resetPreview()
    try {
      const { data } = await adminService.lookupAccount(query.trim())
      setAccount(data)
    } catch (err) {
      toast.error(errorMessage(err, 'Recherche impossible.'))
    } finally {
      setBusy('')
    }
  }

  const askPreview = async () => {
    setBusy('preview')
    try {
      const { data } = await adminService.previewActivation({ user_id: account.user.id, plan, cycle })
      setPreview(data)
    } catch (err) {
      toast.error(errorMessage(err, 'Aperçu impossible.'))
    } finally {
      setBusy('')
    }
  }

  const reasonOk = reason.trim().length >= 5
  const amountOk = kind === 'free' || Number(amount) > 0
  const canConfirm = preview && !preview.blocked && reasonOk && amountOk && !busy

  const confirm = async () => {
    const summary = `Activer l'offre ${PLANS[plan]} (${CYCLES[cycle]}) pour ${account.user.email} ?`
    if (!window.confirm(summary)) return
    setBusy('confirm')
    try {
      const { data } = await adminService.activateSubscription({
        user_id: account.user.id, plan, cycle, kind,
        amount: kind === 'paid' ? Number(amount) : 0,
        reason: reason.trim(),
        commission: kind === 'paid' && commission,
        expected_mode: preview.mode,
      })
      setAccount(data.account)
      resetPreview()
      setReason('')
      toast.success(data.activation.mode === 'schedule' ? 'Offre programmée' : 'Abonnement activé')
      loadHistory()
    } catch (err) {
      toast.error(errorMessage(err, "L'activation a échoué."))
      if (err.response?.status === 409) { resetPreview(); loadHistory() }
    } finally {
      setBusy('')
    }
  }

  return (
    <div style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Activation d'abonnement</h1>
      <p style={{ color: '#666', fontSize: 14, margin: '0 0 20px' }}>
        Activez une offre à la main. Cette page ne débite personne et ne vérifie aucun paiement.
      </p>

      <form onSubmit={search} style={card}>
        <label style={labelStyle} htmlFor="act-search">Compte du client</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input id="act-search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="E-mail, téléphone ou identifiant" autoComplete="off" style={{ ...input, flex: '1 1 200px', width: 'auto' }} />
          <button type="submit" disabled={busy === 'search' || !query.trim()} style={button(busy === 'search' || !query.trim())}>
            <Search size={16} />{busy === 'search' ? 'Recherche…' : 'Chercher'}
          </button>
        </div>
      </form>

      {account && (
        <>
          <div style={{ ...card, overflowWrap: 'anywhere' }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{account.user.name}</div>
            <div style={{ fontSize: 14, color: '#555' }}>
              {account.user.email}{account.user.phone ? ` · ${account.user.phone}` : ''} · n° {account.user.id}
            </div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Offre actuelle : <strong>{PLAN_NAMES[account.user.plan] ?? account.user.plan}</strong></div>
            {account.subscriptions.map((s) => (
              <div key={s.id} style={{ fontSize: 13, color: '#555', marginTop: 4 }}>
                {s.status === 'scheduled' ? 'Programmée' : 'En cours'} : {PLANS[s.plan] ?? s.plan}, {ALL_CYCLES[s.billing_cycle] ?? s.billing_cycle},
                {s.status === 'scheduled' ? ` du ${date(s.started_at)}` : ''} jusqu'au {date(s.next_billing_at)}
              </div>
            ))}
          </div>

          <div style={card}>
            <span style={labelStyle}>Offre</span>
            <Choice name="Offre" options={PLANS} value={plan} onChange={(v) => { setPlan(v); resetPreview() }} />
            <span style={{ ...labelStyle, marginTop: 16 }}>Durée</span>
            <Choice name="Durée" options={CYCLES} value={cycle} onChange={(v) => { setCycle(v); resetPreview() }} />

            {!preview && (
              <button type="button" onClick={askPreview} disabled={busy === 'preview'} style={{ ...button(busy === 'preview'), marginTop: 20 }}>
                {busy === 'preview' ? 'Calcul…' : "Voir l'effet avant d'activer"}
              </button>
            )}

            {preview && (
              <div style={{ marginTop: 20 }}>
                <div style={{ backgroundColor: '#F4F8FC', borderRadius: 12, padding: 14, fontSize: 14, lineHeight: 1.6 }}>
                  <strong>{MODES[preview.mode]}</strong><br />
                  Du {date(preview.starts_at)} au {date(preview.ends_at)}
                </div>
                {[...preview.warnings, ...(preview.blocked ? [preview.blocked] : [])].map((w) => (
                  <div key={w} role="alert" style={{ display: 'flex', gap: 8, backgroundColor: '#FFF4E5', color: '#8a4b00', borderRadius: 12, padding: 12, fontSize: 13, marginTop: 10 }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} /><span>{w}</span>
                  </div>
                ))}

                {!preview.blocked && (
                  <>
                    <span style={{ ...labelStyle, marginTop: 16 }}>Type</span>
                    <Choice name="Type" options={{ paid: 'Paiement reçu', free: 'Accès offert' }} value={kind} onChange={setKind} />

                    {kind === 'paid' && (
                      <div style={{ marginTop: 16, maxWidth: 240 }}>
                        <label style={labelStyle} htmlFor="act-amount">Montant reçu (F CFA)</label>
                        <input id="act-amount" type="number" min="1" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} style={input} />
                        <div style={{ fontSize: 12, color: '#777', marginTop: 4 }}>Prix catalogue : {money(preview.catalog_price)}</div>
                      </div>
                    )}
                    {kind === 'paid' && preview.has_referrer && (
                      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14, marginTop: 14, cursor: 'pointer' }}>
                        <input type="checkbox" checked={commission} onChange={(e) => setCommission(e.target.checked)} style={{ marginTop: 3 }} />
                        Ce client a un parrain : créer sa commission
                      </label>
                    )}

                    <div style={{ marginTop: 16 }}>
                      <label style={labelStyle} htmlFor="act-reason">Motif (obligatoire)</label>
                      <textarea id="act-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3}
                        placeholder={kind === 'paid' ? 'Moyen de paiement et référence de la transaction' : "Pourquoi cet accès est offert, et qui l'a décidé"}
                        style={{ ...input, resize: 'vertical' }} />
                    </div>

                    <button type="button" onClick={confirm} disabled={!canConfirm} style={{ ...button(!canConfirm), marginTop: 16 }}>
                      {busy === 'confirm' ? 'Activation…' : preview.mode === 'schedule' ? "Programmer l'offre" : "Activer l'abonnement"}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}

      <div style={card}>
        <span style={labelStyle}>Dernières activations manuelles</span>
        {history.length === 0 && <div style={{ fontSize: 14, color: '#777' }}>Aucune pour le moment.</div>}
        {history.map((a) => (
          <div key={a.id} style={{ borderTop: '1px solid #f0f0f0', padding: '10px 0', fontSize: 13, overflowWrap: 'anywhere' }}>
            <div style={{ fontSize: 14 }}>
              <strong>{a.user?.email}</strong> · {PLANS[a.subscription?.plan]} {CYCLES[a.subscription?.billing_cycle]} · {a.kind === 'paid' ? money(a.amount) : 'offert'}
            </div>
            <div style={{ color: '#666', marginTop: 2 }}>
              {new Date(a.created_at).toLocaleString('fr-FR')} · fin le {date(a.subscription?.next_billing_at)}
              {a.mode === 'schedule' ? ' · programmée' : ''}{a.commission_created ? ' · commission créée' : ''}
            </div>
            <div style={{ color: '#444', marginTop: 2 }}>{a.reason}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
