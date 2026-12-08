import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-[rgba(34,42,53,0.07)] placeholder:text-[#9CA3AF] focus-visible:border-[#C15F3C] focus-visible:ring-[#C15F3C]/20 aria-invalid:ring-destructive/20 aria-invalid:border-destructive flex field-sizing-content min-h-16 w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#171717] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] hover:border-[rgba(34,42,53,0.12)] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
