import { useId, useState } from 'react'
import { Upload } from 'lucide-react'
import { useLocale } from '../../hooks/useLocale'
import { DATA_LIMITS } from '../../domain/dataLimits'

export const FileDrop = ({ onFile, busy = false, backup = false }: { onFile: (file: File) => void; busy?: boolean; backup?: boolean }) => {
  const { t, number } = useLocale()
  const id = useId()
  const [dragging, setDragging] = useState(false)
  const [rejected, setRejected] = useState(false)
  return <label htmlFor={id} className={`file-drop ${dragging ? 'file-drop-active' : ''}`} onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => {
    event.preventDefault(); setDragging(false)
    if (busy) return
    if (event.dataTransfer.files.length === 1 && event.dataTransfer.files[0]) { setRejected(false); onFile(event.dataTransfer.files[0]) }
    else setRejected(true)
  }}>
    <Upload size={30} aria-hidden="true" /><strong>{t(busy ? 'data.processing' : 'data.dropFile')}</strong>
    <span>{t('data.chooseFile')}</span><small>{t('data.fileLimits', { size: number((backup ? DATA_LIMITS.backupFileBytes : DATA_LIMITS.fileBytes) / 1024 / 1024), count: number(DATA_LIMITS.importRecords) })}</small>
    {rejected && <span role="alert" className="field-error">{t('data.error.file_type')}</span>}
    <input id={id} type="file" accept={backup ? '.json,application/json' : '.csv,.json,text/csv,application/json'} className="file-input" disabled={busy} aria-label={t('data.chooseFile')} onChange={(event) => { const file = event.target.files?.[0]; if (file) { setRejected(false); onFile(file) } event.target.value = '' }} />
  </label>
}
