import * as React from "react"

import { cn } from "@/lib/utils"

// Apple Search / Text field: borderless translucent fill, >=16px font on mobile (prevents iOS zoom),
// accent focus ring, high-contrast placeholder, >=44pt control height.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-[13px] border-0 bg-[var(--fill-2)] px-4 py-2 text-[16px] text-foreground shadow-none",
        "placeholder:text-[var(--placeholder)] selection:bg-[var(--accent)]/20 selection:text-foreground",
        "transition-[background-color,box-shadow] duration-200 ease-out outline-none",
        "hover:bg-[var(--fill)] focus-visible:bg-[var(--card)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]",
        "aria-invalid:outline-2 aria-invalid:outline-[var(--red-fill)]",
        "disabled:cursor-not-allowed disabled:opacity-50 sm:text-[15px]",
        className
      )}
      {...props}
    />
  )
}

export { Input }
