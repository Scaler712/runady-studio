import { AppShellSkeleton, PageHeaderSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <AppShellSkeleton>
      <div className="max-w-5xl mx-auto px-4 py-6 md:px-6 md:py-10">
        <PageHeaderSkeleton />
        {[...Array(2)].map((_, section) => (
          <div key={section} className="mb-10">
            <Skeleton className="h-3 w-24 mb-4" />
            <div className="grid md:grid-cols-3 gap-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-40 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-4 flex flex-col justify-between"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <Skeleton className="w-10 h-10 rounded-xl" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppShellSkeleton>
  );
}
