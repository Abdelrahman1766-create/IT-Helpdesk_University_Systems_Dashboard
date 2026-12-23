import { useId, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '../Button'
import { useLocale } from '../../hooks/useLocale'
import { useModal } from '../../hooks/useModal'

export const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  const ref = useModal()
  const id = useId()
  const { t } = useLocale()
  return <dialog ref={ref} className="data-dialog" aria-labelledby={id} onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="data-dialog-heading"><h2 id={id}>{title}</h2><Button variant="ghost" icon={<X size={20} />} title={t('common.cancel')} onClick={onClose} autoFocus /></div>
    {children}
  </dialog>
}
