import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'delete' | 'outlineDelete' | 'destroy'
type Size = 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink font-semibold hover:bg-accent-2',
  secondary: 'bg-pill text-fg font-semibold hover:bg-pill-2',
  outline: 'border border-line-2 text-fg font-medium hover:bg-white/[0.04] hover:border-line-3',
  ghost: 'text-fg-2 font-medium hover:bg-white/[0.05] hover:text-fg',
  danger: 'bg-danger-surface text-danger-2 font-semibold hover:bg-danger-surface-2',
  /** Quiet until it is about to be pressed. */
  delete: 'text-muted font-medium hover:bg-danger/10 hover:text-danger-2',
  outlineDelete: 'border border-line-2 text-fg-2 font-medium hover:border-danger/40 hover:bg-danger/10 hover:text-danger-2',
  /** The answer to "are you sure?", and nowhere else. */
  destroy: 'bg-destroy text-destroy-ink font-semibold hover:bg-destroy-2',
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-[13px]',
  md: 'h-10 gap-2 rounded-[10px] px-4 text-[14px]',
  lg: 'h-12 gap-2.5 rounded-[11px] px-5 text-[15px]',
}

export function buttonClass(variant: Variant = 'secondary', size: Size = 'md', className?: string): string {
  return cn(
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    className,
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export function Button({ variant, size, loading, className, children, disabled, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...props}>
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
