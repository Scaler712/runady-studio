import { AppShellSkeleton, LibraryPageSkeleton } from "@/components/ui/skeleton";

// /history redirects to /library — mirror the same skeleton.
export default function Loading() {
  return (
    <AppShellSkeleton>
      <LibraryPageSkeleton />
    </AppShellSkeleton>
  );
}
