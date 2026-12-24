"use client"

import * as React from "react"
import * as SwitchPrimitive from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"

// Apple Switch: 51x31pt track, 27pt white knob, green on-state (toggles.md).
// Hit area expanded to >=44x44pt via ::before so small controls remain comfortable to tap.
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer relative inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full",
        "bg-[var(--switch-off)] transition-colors duration-200 ease-out",
        "data-[state=checked]:bg-[var(--green)]",
        "outline-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--accent)]",
        "disabled:cursor-not-allowed disabled:opacity-45",
        "before:absolute before:-inset-[7px] before:rounded-full before:content-['']",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        style={{ transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)" }}
        className={cn(
          "pointer-events-none block size-[27px] rounded-full bg-white",
          "shadow-[0_2px_6px_rgba(0,0,0,0.22),0_1px_1px_rgba(0,0,0,0.14)]",
          "transition-transform duration-300 ease-out",
          "data-[state=checked]:translate-x-[20px] data-[state=unchecked]:translate-x-[2px]"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
