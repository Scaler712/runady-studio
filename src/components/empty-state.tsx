import Link from "next/link";
import { type LucideIcon, Lightbulb } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  tips?: string[];
  secondaryAction?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  tips,
  secondaryAction,
  className = "",
}: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center py-16 px-6 text-center ${className}`}>
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB] flex items-center justify-center mb-5">
        <Icon className="h-6 w-6 text-[#9CA3AF]" />
      </div>
      <h3 className="text-lg font-semibold text-[#171717] mb-1.5">{title}</h3>
      <p className="text-sm text-[#6B7280] max-w-sm mb-6">{description}</p>

      {/* Action buttons */}
      <div className="flex items-center gap-3 mb-6">
        {actionLabel && actionHref && (
          <Link
            href={actionHref}
            className="px-5 py-2.5 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#2a2a2a] transition-all"
          >
            {actionLabel}
          </Link>
        )}
        {actionLabel && onAction && !actionHref && (
          <button
            onClick={onAction}
            className="px-5 py-2.5 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#2a2a2a] transition-all"
          >
            {actionLabel}
          </button>
        )}
        {secondaryAction && secondaryAction.href && (
          <Link
            href={secondaryAction.href}
            className="px-5 py-2.5 border border-[rgba(34,42,53,0.06)] text-[#6B7280] text-sm font-medium rounded-xl hover:border-[#171717] hover:text-[#171717] transition-all"
          >
            {secondaryAction.label}
          </Link>
        )}
        {secondaryAction && secondaryAction.onClick && !secondaryAction.href && (
          <button
            onClick={secondaryAction.onClick}
            className="px-5 py-2.5 border border-[rgba(34,42,53,0.06)] text-[#6B7280] text-sm font-medium rounded-xl hover:border-[#171717] hover:text-[#171717] transition-all"
          >
            {secondaryAction.label}
          </button>
        )}
      </div>

      {/* Tips */}
      {tips && tips.length > 0 && (
        <div className="mt-2 max-w-md w-full">
          <div className="rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] p-4 text-left">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              <span className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider">Tips</span>
            </div>
            <ul className="space-y-2">
              {tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-[#6B7280]">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#9CA3AF] flex-shrink-0" />
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
