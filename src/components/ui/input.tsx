import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-[#9CA3AF] selection:bg-[#C15F3C]/15 selection:text-[#171717] border-[rgba(34,42,53,0.07)] h-9 w-full min-w-0 rounded-xl border bg-white px-3 py-1 text-sm text-[#171717] transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-[#C15F3C] focus-visible:ring-[#C15F3C]/20 focus-visible:ring-[3px]",
        "hover:border-[rgba(34,42,53,0.12)]",
        "aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
