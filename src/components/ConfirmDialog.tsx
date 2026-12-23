import { useId } from 'react'
import { useLocale } from '../hooks/useLocale'
import { Button } from './Button'
import { useModal } from '../hooks/useModal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

const OpenConfirmDialog = ({ title, body, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) => {
  const { t } = useLocale()
  const ref = useModal()
  const id = useId()
  return <dialog ref={ref} className="confirm-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onCancel={(event) => { event.preventDefault(); onCancel() }}>
    <h2 id={`${id}-title`}>{title}</h2>
    <p id={`${id}-body`}>{body}</p>
    <div className="dialog-actions">
      <Button variant="secondary" onClick={onCancel} autoFocus>{t('common.cancel')}</Button>
      <Button variant="danger" onClick={onConfirm} data-testid="confirm-action">{confirmLabel}</Button>
    </div>
  </dialog>
}

export const ConfirmDialog = (props: ConfirmDialogProps) => props.open ? <OpenConfirmDialog {...props} /> : null
