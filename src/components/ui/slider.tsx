"use client"

import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"

import { cn } from "@/lib/utils"

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  disabled,
  onClick,
  onMouseDown,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const _values = React.useMemo(
    () =>
      Array.isArray(value)
        ? value
        : Array.isArray(defaultValue)
          ? defaultValue
          : [min, max],
    [value, defaultValue, min, max]
  )

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn(
        "relative flex h-8 w-full touch-none cursor-pointer items-center select-none",
        "data-[disabled]:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-8 data-[orientation=vertical]:flex-col",
        className
      )}
      disabled={disabled}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault()
          return
        }
        onClick?.(event)
      }}
      onMouseDown={disabled ? undefined : onMouseDown}
      onKeyDown={disabled ? undefined : onKeyDown}
      onKeyUp={disabled ? undefined : onKeyUp}
      onPointerDown={(event) => {
        if (disabled) {
          event.preventDefault()
          return
        }
        onPointerDown?.(event)
      }}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className={cn(
          "relative grow overflow-hidden rounded-full bg-[var(--fill-2)] data-[orientation=horizontal]:h-1 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1"
        )}
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className={cn(
            "absolute bg-[var(--accent-fill)] data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full"
          )}
        />
      </SliderPrimitive.Track>
      {Array.from({ length: _values.length }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          aria-label="不透明度"
          className={cn(
            "block size-6 shrink-0 rounded-full border-0 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22),0_1px_2px_rgba(0,0,0,0.12)]",
            "transition-transform duration-200 ease-out outline-none hover:scale-105 active:scale-105",
            "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--accent)]",
            "disabled:cursor-not-allowed data-[disabled]:cursor-not-allowed disabled:opacity-50"
          )}
        />
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
