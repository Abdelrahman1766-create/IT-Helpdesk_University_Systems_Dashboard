import { AlertTriangle, Download, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useTicketStore } from '../hooks/useTicketStore'
import { useAppTheme } from '../hooks/useAppTheme'
import { useLocale } from '../hooks/useLocale'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { isMessageKey } from '../i18n/catalogs'

export const StorageNotice = () => {
  const store = useTicketStore()
  const { storageError } = useAppTheme()
  const { t } = useLocale()
  const [confirmRecovery, setConfirmRecovery] = useState(false)
  const raw = store.getRecoveryText()
  const actionKey = `data.error.${store.actionError ?? ''}`
  const downloadRecovery = () => {
    if (raw === null) return
    const url = URL.createObjectURL(new Blob([raw], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'helpdesk-recovery.txt'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  if (!store.issue && !store.actionError && !storageError) return null
  return (
    <section className="storage-notice" role="alert" aria-label={t('storage.label')}>
      <AlertTriangle size={20} aria-hidden="true" />
      <div>
        <strong>{t(store.issue ? 'storage.title' : store.actionError ? 'action.failed' : 'theme.notSaved')}</strong>
        <p>{store.issue ? t(`storage.${store.issue}`) : store.actionError && isMessageKey(actionKey) ? t(actionKey) : t(store.actionError ? 'action.failedBody' : 'theme.saveFailed')}</p>
        {store.issue && <div className="notice-actions">
          <Button variant="secondary" size="sm" onClick={store.retryStorage} icon={<RefreshCw size={16} />}>{t('storage.reload')}</Button>
          {raw !== null && <Button variant="secondary" size="sm" onClick={downloadRecovery} icon={<Download size={16} />}>{t('storage.download')}</Button>}
          {(store.issue === 'corrupted' || store.issue === 'unsupported_version') && <Button variant="danger" size="sm" onClick={() => setConfirmRecovery(true)}>{t('storage.restart')}</Button>}
        </div>}
      </div>
      <ConfirmDialog open={confirmRecovery} title={t('storage.restart')} body={t('storage.confirmRestart')} confirmLabel={t('storage.restart')} onCancel={() => setConfirmRecovery(false)} onConfirm={() => { setConfirmRecovery(false); store.recoverStorage() }} />
    </section>
  )
}
