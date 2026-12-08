import { AppShellSkeleton, FormSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <AppShellSkeleton>
      <div className="p-4 md:p-8 max-w-7xl mx-auto">
        <Skeleton className="h-3 w-32 mb-3" />
        <Skeleton className="h-8 w-32 mb-6" />
        <div className="flex gap-2 border-b border-[rgba(34,42,53,0.07)] pb-3 mb-8 overflow-hidden">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-9 w-24 shrink-0" />
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6 max-w-2xl" style={{ boxShadow: "var(--shadow-card)" }}>
          <FormSkeleton />
        </div>
      </div>
    </AppShellSkeleton>
  );
}
