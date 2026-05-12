import { useState, useEffect } from 'react'

export interface Toast {
  id: string
  title?: string
  description?: string
  variant?: 'default' | 'destructive'
}

export interface ToastProps {
  id: string
  title?: string
  description?: string
  variant?: 'default' | 'destructive'
  onClose?: () => void
}

let toastCounter = 0

const toastState = {
  toasts: [] as Toast[],
  listeners: [] as ((toasts: Toast[]) => void)[]
}

function addToast(toast: Omit<Toast, 'id'>) {
  const id = `toast-${++toastCounter}`
  const newToast = { ...toast, id }
  toastState.toasts.push(newToast)
  toastState.listeners.forEach(listener => listener([...toastState.toasts]))

  // Auto-remove after 5 seconds
  setTimeout(() => {
    removeToast(id)
  }, 5000)

  return id
}

function removeToast(id: string) {
  const index = toastState.toasts.findIndex(toast => toast.id === id)
  if (index > -1) {
    toastState.toasts.splice(index, 1)
    toastState.listeners.forEach(listener => listener([...toastState.toasts]))
  }
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    const listener = (newToasts: Toast[]) => {
      setToasts(newToasts)
    }
    
    toastState.listeners.push(listener)
    
    return () => {
      const index = toastState.listeners.indexOf(listener)
      if (index > -1) {
        toastState.listeners.splice(index, 1)
      }
    }
  }, [])

  const toast = (props: Omit<Toast, 'id'>) => {
    return addToast(props)
  }

  const dismiss = (id?: string) => {
    if (id) {
      removeToast(id)
    } else {
      // Clear all toasts
      toastState.toasts.length = 0
      toastState.listeners.forEach(listener => listener([]))
    }
  }

  return {
    toast,
    dismiss,
    toasts
  }
}