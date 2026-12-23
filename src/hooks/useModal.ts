import { useLayoutEffect, useRef } from 'react'

export const useModal = () => {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog?.showModal()
    return () => {
      if (dialog?.open) dialog.close()
      document.body.style.overflow = overflow
      queueMicrotask(() => {
        if (document.querySelector('dialog[open]')) return
        const target = opener instanceof HTMLElement && opener.isConnected ? opener : document.getElementById('page-heading')
        target?.focus({ preventScroll: true })
      })
    }
  }, [])
  return ref
}
