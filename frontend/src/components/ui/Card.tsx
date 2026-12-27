import { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('card', className)}>{children}</div>
  )
}

export function CardHeader({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('mb-4', className)}>{children}</div>
  )
}

export function CardTitle({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <h3 className={cn('text-lg font-semibold text-white', className)}>{children}</h3>
  )
}

export function CardContent({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn(className)}>{children}</div>
  )
}

export function CardFooter({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('mt-4 flex items-center gap-2', className)}>{children}</div>
  )
}