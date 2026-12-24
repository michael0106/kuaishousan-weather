import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none",
    "transition-[transform,background-color,color,box-shadow,opacity] duration-200 ease-out",
    "active:scale-[0.97] active:opacity-85",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
    "disabled:pointer-events-none disabled:opacity-45",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        // Apple Prominent (tinted) button — filled accent with >=4.5:1 white label.
        default:
          "rounded-[14px] bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] hover:bg-[var(--accent-fill-hover)]",
        destructive:
          "rounded-[14px] bg-[var(--red-fill)] text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)] hover:bg-[var(--red-fill-hover)]",
        // Apple Plain/Bordered neutral fill — no heavy border box.
        outline:
          "rounded-[14px] border-0 bg-[var(--fill-2)] text-foreground hover:bg-[var(--fill)]",
        // Apple Tinted button — soft accent tint with >=4.5:1 accent-text label.
        secondary:
          "rounded-[14px] border-0 bg-[color-mix(in_srgb,var(--accent-fill)_13%,var(--card))] text-accent-text hover:bg-[color-mix(in_srgb,var(--accent-fill)_20%,var(--card))]",
        ghost:
          "rounded-[12px] bg-transparent text-foreground hover:bg-[var(--fill-1)]",
        link:
          "rounded-md text-accent-text underline-offset-4 hover:underline active:scale-100 active:opacity-70",
      },
      size: {
        default: "min-h-11 sm:min-h-10 px-4 py-2 text-[15px]",
        sm: "min-h-10 sm:min-h-8 rounded-[11px] px-3 py-1.5 text-[13px]",
        lg: "min-h-12 rounded-[16px] px-6 py-3 text-[16px]",
        icon: "size-11 rounded-full",
        "icon-sm": "size-10 sm:size-9 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
