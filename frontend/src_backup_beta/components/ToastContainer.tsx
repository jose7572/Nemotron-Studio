import { useState, useCallback } from 'react'
import { Toast } from './Toast'

type ToastType = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
  id: number
  type: ToastType
  message: string
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const showToast = useCallback((type: ToastType, message: string) => {
    const id = Date.now()
    setToasts((prev) => [...prev, { id, type, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5000)
  }, [])

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <Toast
          key={t.id}
          type={t.type}
          message={t.message}
          onClose={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
        />
      ))}
    </div>
  )
}

// Export a global toast function
let toastSetter: ((type: ToastType, message: string) => void) | null = null

export function setToastSetter(setter: (type: ToastType, message: string) => void) {
  toastSetter = setter
}

export function toast(type: ToastType, message: string) {
  if (toastSetter) {
    toastSetter(type, message)
  }
}