import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "circular" | "text" | "button";
}

export function Skeleton({
  className,
  variant = "default",
  ...props
}: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-[#F3F4F6]",
        variant === "circular" && "rounded-full",
        variant === "text" && "rounded h-4",
        variant === "button" && "rounded-xl h-10",
        variant === "default" && "rounded-xl",
        className
      )}
      {...props}
    />
  );
}

// Preset skeleton layouts
export function CardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
      <Skeleton className="aspect-video rounded-none" />
      <div className="p-4 space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
  );
}

export function VideoCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
      <Skeleton className="aspect-[9/16] rounded-none" />
      <div className="p-3 space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}

export function ListItemSkeleton() {
  return (
    <div className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]" style={{ boxShadow: 'var(--shadow-card)' }}>
      <Skeleton variant="circular" className="w-12 h-12" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <Skeleton className="h-8 w-20" />
    </div>
  );
}

export function TableRowSkeleton() {
  return (
    <div className="flex items-center gap-4 p-4 border-b border-[rgba(34,42,53,0.04)]">
      <Skeleton className="h-4 w-1/4" />
      <Skeleton className="h-4 w-1/4" />
      <Skeleton className="h-4 w-1/4" />
      <Skeleton className="h-4 w-1/4" />
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton variant="button" className="w-full" />
    </div>
  );
}

// ─── Route-level loading shells ───────────────────────────────
// loading.tsx files render OUTSIDE AppLayout (pages mount AuthGuard/AppLayout
// themselves), so this static shell mimics the app chrome — fixed sidebar
// rail + mobile top bar — without mounting auth hooks or the task poller.
// Keeps the silhouette stable across the Suspense swap.

export function AppShellSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FCFCFC]">
      {/* Desktop sidebar rail (collapsed width) */}
      <div className="hidden lg:flex fixed left-0 top-0 bottom-0 w-14 bg-white border-r border-[rgba(34,42,53,0.07)] z-30 flex-col items-center py-4 gap-2">
        <Skeleton variant="circular" className="w-8 h-8 mb-4" />
        {[...Array(7)].map((_, i) => (
          <Skeleton key={i} variant="circular" className="w-7 h-7" />
        ))}
        <div className="flex-1" />
        <Skeleton variant="circular" className="w-7 h-7" />
      </div>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-white border-b border-[rgba(34,42,53,0.07)] z-30 flex items-center justify-between px-4">
        <Skeleton variant="circular" className="w-7 h-7" />
        <Skeleton className="h-5 w-16" />
        <Skeleton variant="circular" className="w-7 h-7" />
      </div>
      <main className="lg:ml-14 pt-14 lg:pt-0">{children}</main>
    </div>
  );
}

export function PageHeaderSkeleton({ actions = 0 }: { actions?: number }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
      <div>
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72 mt-3" />
      </div>
      {actions > 0 && (
        <div className="flex items-center gap-3">
          {[...Array(actions)].map((_, i) => (
            <Skeleton key={i} variant="button" className="w-32" />
          ))}
        </div>
      )}
    </div>
  );
}

export function PillRowSkeleton({ count = 5 }: { count?: number }) {
  const widths = ["w-12", "w-24", "w-20", "w-28", "w-16", "w-24", "w-20", "w-28"];
  return (
    <div className="flex gap-2 flex-wrap mb-6">
      {[...Array(count)].map((_, i) => (
        <Skeleton key={i} variant="circular" className={`h-8 ${widths[i % widths.length]}`} />
      ))}
    </div>
  );
}

// Shared by /library and /history (history redirects to library)
export function LibraryPageSkeleton() {
  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8">
      <PageHeaderSkeleton actions={2} />
      <PillRowSkeleton count={6} />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {[...Array(10)].map((_, i) => (
          <VideoCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4" style={{ boxShadow: 'var(--shadow-card)' }}>
            <Skeleton className="h-4 w-1/2 mb-2" />
            <Skeleton className="h-8 w-1/3" />
          </div>
        ))}
      </div>

      {/* Content grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
