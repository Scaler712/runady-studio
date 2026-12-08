import { AppShellSkeleton, CardSkeleton, PageHeaderSkeleton } from "@/components/ui/skeleton";

export default function InfluencersLoading() {
  return (
    <AppShellSkeleton>
      <div className="max-w-6xl mx-auto px-6 py-12">
        <PageHeaderSkeleton actions={3} />
        <div className="grid md:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    </AppShellSkeleton>
  );
}
