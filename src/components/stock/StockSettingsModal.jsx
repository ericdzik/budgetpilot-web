import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import { productService, apiError } from '../../services/productService'

const PRIMARY = '#1E88E5'

/** Réglages du stock de l'entreprise : refuser ou non les ventes qui dépassent le stock. */
export default function StockSettingsModal({ isOpen, onClose, blockNegative, onChanged }) {
  const [block, setBlock] = useState(!!blockNegative)
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (isOpen) setBlock(!!blockNegative) }, [isOpen, blockNegative])

  const toggle = async () => {
    const next = !block
    setBusy(true)
    setBlock(next)
    try {
      const res = await productService.updateSettings({ block_negative_stock: next })
      setBlock(!!res.data.block_negative_stock)
      toast.success(res.data.message)
      onChanged?.()
    } catch (e) {
      setBlock(!next)
      toast.error(apiError(e))
    } finally { setBusy(false) }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Réglages du stock" size="md">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#111' }}>Refuser les ventes au-delà du stock</div>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: '#666', lineHeight: 1.5 }}>
            {block
              ? 'Une facture dont la quantité dépasse le stock est refusée. Le stock ne passe jamais sous zéro.'
              : 'La vente est enregistrée avec un avertissement et le stock peut passer sous zéro.'}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={block} aria-label="Refuser les ventes au-delà du stock"
          onClick={toggle} disabled={busy}
          style={{ flexShrink: 0, width: 46, height: 26, borderRadius: 13, border: 'none', padding: 2, cursor: busy ? 'default' : 'pointer', background: block ? PRIMARY : '#cfd4da', transition: 'background .2s', display: 'flex', justifyContent: block ? 'flex-end' : 'flex-start' }}>
          <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.3)' }} />
        </button>
      </div>
      <button type="button" onClick={onClose}
        style={{ width: '100%', marginTop: 20, padding: '12px 0', background: '#000', color: '#fff', border: 'none', borderRadius: 8, fontSize: 16, cursor: 'pointer' }}>
        Fermer
      </button>
    </Modal>
  )
}
