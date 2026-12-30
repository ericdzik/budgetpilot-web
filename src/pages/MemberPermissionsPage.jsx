import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import UserBadge from '../components/ui/UserBadge'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { teamService } from '../services/teamService'
import { Avatar, BackButton, PillButton, RoleTag } from '../components/team/teamUi'
import { BLUE, GUTTER, initials } from '../components/team/teamConstants'

const apiMessage = (error, fallback) => error.response?.data?.message || fallback

/**
 * Réglage des permissions d'une personne de l'équipe : une case à cocher devant chaque fonctionnalité.
 * Réservé au dirigeant. Cocher une action qui suppose de voir (écrire, supprimer…) coche aussi « voir » ;
 * décocher « voir » décoche tout ce qui en dépend.
 */
export default function MemberPermissionsPage() {
  const { id, memberId } = useParams()
  const companyId = Number(id)
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [rights, setRights] = useState({})
  const [saved, setSaved] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const apply = (payload) => {
    const map = {}
    payload.groups.forEach((g) => g.items.forEach((it) => { map[it.key] = it.allowed }))
    setData(payload); setRights(map); setSaved(map)
  }

  useEffect(() => {
    teamService.memberPermissions(companyId, memberId)
      .then(({ data: payload }) => { apply(payload); setError(null) })
      .catch((e) => setError(apiMessage(e, 'Impossible de charger les droits. Vérifiez votre connexion.')))
      .finally(() => setLoading(false))
  }, [companyId, memberId])

  const needs = useMemo(() => {
    const map = {}
    data?.groups.forEach((g) => g.items.forEach((it) => { if (it.needs) map[it.key] = it.needs }))
    return map
  }, [data])

  const toggle = (key) => setRights((prev) => {
    const next = { ...prev }
    if (!next[key]) {
      next[key] = true
      if (needs[key]) next[needs[key]] = true            // écrire suppose de voir
    } else {
      next[key] = false
      Object.keys(needs).forEach((dependent) => { if (needs[dependent] === key) next[dependent] = false })
    }
    return next
  })

  const dirty = Object.keys(rights).some((k) => rights[k] !== saved[k])

  const save = async () => {
    setSaving(true)
    try {
      const { data: payload } = await teamService.updateMemberPermissions(companyId, memberId, rights)
      apply(payload)
      toast.success('Droits enregistrés')
    } catch (e) {
      toast.error(apiMessage(e, "Impossible d'enregistrer les droits."))
    } finally { setSaving(false) }
  }

  const reset = async () => {
    setConfirmReset(false)
    try {
      const { data: payload } = await teamService.resetMemberPermissions(companyId, memberId)
      apply(payload)
      toast.success('Droits du profil rétablis')
    } catch (e) {
      toast.error(apiMessage(e, 'Impossible de rétablir les droits.'))
    }
  }

  const member = data?.member
  const back = () => navigate(`/team/${companyId}`)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: `18px ${GUTTER}` }}>
        <BackButton onClick={back} />
        <h1 style={{ fontSize: 'clamp(24px, 4vw, 32px)', fontWeight: '700', color: '#111', margin: 0, flex: 1 }}>Permissions</h1>
        <UserBadge size={48} />
      </div>

      <div style={{ flex: 1, padding: `8px ${GUTTER} 120px`, maxWidth: 760, width: '100%', boxSizing: 'border-box' }}>
        {loading && <p style={{ color: '#757575' }}>Chargement…</p>}

        {!loading && !data && (
          <div style={{ backgroundColor: '#f5f5f5', borderRadius: 20, padding: 24 }}>
            <p style={{ margin: 0, fontSize: 15, color: '#333' }}>{error}</p>
          </div>
        )}

        {data && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
              <Avatar size={56} text={initials(member.name || member.email)} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 600, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{member.name}</p>
                <p style={{ margin: '2px 0 0', fontSize: 15, color: '#757575', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{member.email}</p>
              </div>
              <RoleTag role={member.role} />
            </div>
            <p style={{ margin: '12px 0 20px', fontSize: 16, color: '#555' }}>
              Cochez ce que cette personne peut faire. Les cases suivent son profil tant que vous n'y touchez pas.
            </p>

            {data.groups.map((group) => (
              <section key={group.key} style={{ border: '1px solid #E5E7EB', borderRadius: 16, marginBottom: 14, overflow: 'hidden', background: '#fff' }}>
                <h2 style={{ margin: 0, padding: '14px 18px', fontSize: 18, fontWeight: 700, color: '#111', background: '#F7F8FA' }}>{group.label}</h2>
                {group.items.map((item, i) => (
                  <label key={item.key} style={{
                    display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', cursor: 'pointer',
                    borderTop: i === 0 ? 'none' : '1px solid #F0F2F5',
                  }}>
                    <input
                      type="checkbox" checked={!!rights[item.key]} onChange={() => toggle(item.key)}
                      style={{ width: 22, height: 22, accentColor: BLUE, cursor: 'pointer', flexShrink: 0, margin: 0 }}
                    />
                    <span style={{ flex: 1, minWidth: 0, fontSize: 17, color: '#111' }}>{item.label}</span>
                    {rights[item.key] !== item.role_default && (
                      <span style={{ fontSize: 13, color: '#B26A00', background: '#FFF3E0', borderRadius: 10, padding: '2px 9px', whiteSpace: 'nowrap' }}>
                        {rights[item.key] ? 'Ajouté' : 'Retiré'}
                      </span>
                    )}
                  </label>
                ))}
              </section>
            ))}

            {member.custom_permissions && (
              <button onClick={() => setConfirmReset(true)} style={{ border: 'none', background: 'none', color: BLUE, fontSize: 16, fontWeight: 600, cursor: 'pointer', padding: '6px 2px' }}>
                Rétablir les droits habituels du profil
              </button>
            )}
          </>
        )}
      </div>

      {data && (
        <div style={{ position: 'sticky', bottom: 0, background: '#fff', borderTop: '1px solid #E5E7EB', padding: `12px ${GUTTER}`, display: 'flex', justifyContent: 'center' }}>
          <PillButton onClick={save} disabled={!dirty || saving} style={{ width: '100%', maxWidth: 420 }}>
            {saving ? 'Enregistrement…' : dirty ? 'Enregistrer' : 'Aucun changement'}
          </PillButton>
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        icon="warning"
        title="Rétablir les droits habituels ?"
        message={member ? `${member.name} retrouvera exactement les droits de son profil.` : ''}
        confirmLabel="Rétablir"
        confirmColor="#1E88E5"
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  )
}
