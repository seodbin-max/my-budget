import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex w-full items-center justify-center rounded-control font-bold text-16 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link',
  {
    variants: {
      variant: {
        primary: 'h-14 bg-pri text-white',
        secondary: 'h-12 bg-field text-ink',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
)

export function Button({
  className,
  variant,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button type="button" className={cn(buttonVariants({ variant }), className)} {...props} />
}
