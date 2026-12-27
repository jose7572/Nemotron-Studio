import { cn } from '../../lib/utils'

export function Badge({ className, variant = 'default', children }: { className?: string; variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'secondary'; children: React.ReactNode }) {
  const variants = {
    default: 'badge-gray',
    primary: 'badge-primary',
    success: 'badge-success',
    warning: 'badge-warning',
    danger: 'badge-danger',
    secondary: 'badge-gray',
  }
  return (
    <span className={cn(variants[variant], className)}>{children}</span>
  )
}