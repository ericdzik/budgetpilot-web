import { useState } from 'react'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../ui/Modal'
import { productService, apiError } from '../../services/productService'

const PRIMARY = '#1E88E5'

/** Export du stock ou des mouvements, avec les filtres affichés à l'écran, en Excel ou en CSV. */
export default function ExportModal({ isOpen, onClose, what, params = {}, title, note }) {
  const [busy, setBusy] = useState('')

  const run = async (format) => {
    setBusy(format)
    try {
      const res = await productService.exportFile({ ...params, what, format })
      const match = /filename="?([^";]+)"?/.exec(res.headers['content-disposition'] || '')
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = match ? match[1] : `${what}.${format}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('Fichier téléchargé')
      onClose()
    } catch (e) {
      // la réponse d'erreur est aussi un blob : on la relit pour afficher le message du serveur
      let message
      try { message = JSON.parse(await e.response.data.text()).message } catch { /* message par défaut */ }
      toast.error(message || apiError(e, 'Export impossible'))
    } finally { setBusy('') }
  }

  const button = (format, label, hint, Icon) => (
    <button type="button" onClick={() => run(format)} disabled={!!busy}
      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '14px 16px', marginBottom: 10, background: '#fff', border: '1px solid #e0e0e0', borderRadius: 12, cursor: busy ? 'default' : 'pointer', textAlign: 'left', opacity: busy && busy !== format ? 0.5 : 1 }}>
      <Icon size={22} color={PRIMARY} style={{ flexShrink: 0 }} />
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 16, fontWeight: 700, color: '#111' }}>{busy === format ? 'Préparation…' : label}</span>
        <span style={{ display: 'block', fontSize: 13, color: '#666' }}>{hint}</span>
      </span>
    </button>
  )

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      {note && <p style={{ margin: '0 0 14px', fontSize: 14, color: '#666', lineHeight: 1.5 }}>{note}</p>}
      {button('xlsx', 'Excel (.xlsx)', 'Colonnes mises en forme, prêt à ouvrir', FileSpreadsheet)}
      {button('csv', 'CSV (.csv)', 'Fichier simple, lisible par tous les tableurs', FileText)}
    </Modal>
  )
}
