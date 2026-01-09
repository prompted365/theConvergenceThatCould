
import * as React from 'react'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', ...props }, ref) => (
    <button
      ref={ref}
      className={`inline-flex items-center rounded-xl px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white text-sm font-medium shadow ${className}`}
      {...props}
    />
  )
)
Button.displayName = 'Button'
