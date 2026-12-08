import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-[13px] font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[#C15F3C]/30 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 aria-invalid:border-destructive cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#171717] text-white rounded-xl hover:bg-[#2A2A2A]",
        destructive:
          "bg-destructive text-white rounded-xl hover:bg-destructive/90 focus-visible:ring-destructive/20",
        outline:
          "border border-[rgba(34,42,53,0.07)] bg-white rounded-xl hover:bg-[#F3F4F6] hover:text-[#171717] text-[#6B7280]",
        secondary:
          "bg-[#F9FAFB] text-[#374151] rounded-xl hover:bg-[#F3F4F6]",
        ghost:
          "bg-transparent text-[#6B7280] rounded-xl hover:bg-[#F3F4F6] hover:text-[#171717]",
        link: "text-[#C15F3C] underline-offset-4 hover:underline",
        brand: "bg-[#C15F3C] text-white rounded-full hover:bg-[#A8502F] hover:shadow-lg hover:shadow-[#C15F3C]/20",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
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
  variant = "default",
  size = "default",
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
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
