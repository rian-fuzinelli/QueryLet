import { useCallback, useEffect, useRef, useState } from 'react'

export interface ToastState {
  id: number
  text: string
}

export function useToast(duration = 2200) {
  const [toast, setToast] = useState<ToastState | null>(null)
  const idRef = useRef(0)

  const showToast = useCallback((text: string) => {
    idRef.current += 1
    setToast({ id: idRef.current, text })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), duration)
    return () => clearTimeout(timer)
  }, [toast, duration])

  return { toast, showToast }
}
