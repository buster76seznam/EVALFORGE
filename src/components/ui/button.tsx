import { cn } from '@/lib/cn'
import { ButtonHTMLAttributes, forwardRef } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}
export const Button = forwardRef<HTMLButtonElement, Props>(({ className, variant = 'default', size = 'md', ...props }, ref) => {
  const v = {
    default: 'bg-accent text-white hover:bg-accent-hover',
    outline: 'border border-border text-text hover:bg-surface-2',
    ghost: 'text-text hover:bg-surface-2',
    danger: 'bg-danger text-white hover:opacity-90',
  }[variant]
  const s = size === 'sm' ? 'px-2 py-1 text-sm' : 'px-3 py-2 text-sm'
  return <button ref={ref} className={cn('rounded-md font-medium transition-colors', v, s, className)} {...props} />
})
Button.displayName = 'Button'