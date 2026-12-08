import { AppShellSkeleton, PageHeaderSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function WorkflowsLoading() {
  return (
    <AppShellSkeleton>
      <div className="p-6 max-w-6xl mx-auto">
        <PageHeaderSkeleton actions={2} />
        <Skeleton className="h-3 w-24 mb-4" />
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: "var(--shadow-card)" }}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-4 border-b border-[rgba(34,42,53,0.04)] last:border-b-0">
              <Skeleton variant="circular" className="w-9 h-9" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/5" />
              </div>
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </AppShellSkeleton>
  );
}
